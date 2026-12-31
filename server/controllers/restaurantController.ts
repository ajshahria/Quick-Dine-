import { Request, Response } from "express";
import type { Types } from "mongoose";
import { Restaurant } from "../models/Restaurant.js";
import { sessionUser } from "../lib/session.js";
import { bookingDate, isFutureSlot, objectId, paging, positiveInteger, text } from "../lib/validation.js";
import { HttpError } from "../lib/errors.js";
import { reviewStats, withRatings } from "../services/ratings.js";
import { sameWorld, seatings } from "../services/reservations.js";
import { largestParty, startMinute } from "../services/tables.js";
// A search for 19:00 also shows tables up to an hour either side.
const SEARCH_WINDOW_MINUTES = 60;
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function values(value: unknown, label: string) {
  const items = Array.isArray(value) ? value : [value];
  if (items.length > 20) throw new HttpError(400, `Too many ${label} filters`);
  return items.map(v => text(v, label, 80));
}
export const getRestaurants = async (req: Request, res: Response): Promise<void> => {
  const { search, priceRange, rating, location, sort, cuisine } = req.query;
  const query: Record<string, unknown> = { status:"approved", ...sameWorld(await sessionUser(req)) };
  if (search !== undefined) {
    const pattern = escapeRegex(text(search, "Search", 100));
    query.$or = ["name", "tags", "location"].map(field => ({ [field]:{ $regex:pattern, $options:"i" } }));
  }
  if (cuisine !== undefined) query.cuisine = { $in:values(cuisine, "Cuisine").map(c => new RegExp(`^${escapeRegex(c)}$`, "i")) };
  if (priceRange !== undefined) {
    const prices = values(priceRange, "Price");
    if (prices.some(p => !["$", "$$", "$$$", "$$$$"].includes(p))) throw new HttpError(400, "Invalid price range");
    query.priceRange = { $in:prices };
  }
  if (rating !== undefined) {
    const value = Number(text(rating, "Rating", 5));
    if (!Number.isFinite(value) || value < 1 || value > 5) throw new HttpError(400, "Rating must be between 1 and 5");
    query._id = { $in:[...await reviewStats()].filter(([, s]) => s.rating >= value).map(([id]) => id) };
  }
  if (location !== undefined) query.location = { $regex:escapeRegex(text(location, "Location", 100)), $options:"i" };
  if (sort !== undefined && !["rating", "price_low", "price_high", ""].includes(sort as string)) throw new HttpError(400, "Invalid sort option");
  const sorting: Record<string, 1 | -1> = sort === "price_low" ? {priceRange:1} : sort === "price_high" ? {priceRange:-1} : {createdAt:-1};
  sorting._id = -1; // stable order across pages
  if (req.query.date !== undefined) {
    // A bookable search needs every match checked against live bookings, so it pages afterwards.
    const date = bookingDate(req.query.date);
    const guests = positiveInteger(Number(req.query.guests ?? 2), "Guest count");
    const near = req.query.time === undefined ? null : text(req.query.time, "Time", 5);
    if (near && !/^([01]\d|2[0-3]):[0-5]\d$/.test(near)) throw new HttpError(400, "Time must use HH:mm");
    const { page, limit, skip } = paging(req.query, 12);
    const matches = await Restaurant.find(query).sort(sorting);
    const { all } = await seatings(matches.map(r => r._id as Types.ObjectId), date);
    const byRestaurant = new Map<string, typeof all>();
    for (const s of all) byRestaurant.set(s.restaurant.toString(), [...(byRestaurant.get(s.restaurant.toString()) || []), s]);
    const open = (await withRatings(matches)).map((data, i) => ({ data, r:matches[i] })).map(({ data, r }) => ({ ...data, availableTimes:r.availableSlots.filter(time =>
      isFutureSlot(date, time) && (!near || Math.abs(startMinute(date, time) - startMinute(date, near)) <= SEARCH_WINDOW_MINUTES)
      && largestParty(r, byRestaurant.get(r.id) || [], date, time) >= guests) })).filter(r => r.availableTimes.length);
    if (sort === "rating") open.sort((a, b) => b.rating - a.rating);
    res.json({ items:open.slice(skip, skip + limit), total:open.length, page }); return;
  }
  if (sort === "rating") {
    const rated = (await withRatings(await Restaurant.find(query).sort(sorting))).sort((a, b) => b.rating - a.rating);
    if (req.query.page === undefined && req.query.limit === undefined) { res.json(rated); return; }
    const { page, limit, skip } = paging(req.query, 12);
    res.json({ items:rated.slice(skip, skip + limit), total:rated.length, page }); return;
  }
  // Paging is opt-in so existing clients that expect a plain array keep working.
  if (req.query.page === undefined && req.query.limit === undefined) { res.json(await withRatings(await Restaurant.find(query).sort(sorting))); return; }
  const { page, limit, skip } = paging(req.query, 12);
  const [items, total] = await Promise.all([Restaurant.find(query).sort(sorting).skip(skip).limit(limit), Restaurant.countDocuments(query)]);
  res.json({ items:await withRatings(items), total, page });
};
export const getFeaturedRestaurants = async (req: Request, res: Response): Promise<void> => {
  res.json(await withRatings(await Restaurant.find({ status:"approved", ...sameWorld(await sessionUser(req)), $or:[{featured:true}, {exclusive:true}] }).limit(6)));
};
export const getRestaurantsBySlug = async (req: Request, res: Response): Promise<void> => {
  const restaurant = await Restaurant.findOne({ slug:req.params.slug });
  const user = await sessionUser(req);
  if (!restaurant || !!restaurant.isDemo !== !!user?.isDemo) throw new HttpError(404, "Restaurant not found");
  if (restaurant.status !== "approved") {
    if (!user || (user.role !== "admin" && restaurant.owner.toString() !== user._id.toString())) throw new HttpError(404, "Restaurant not found");
  }
  res.json((await withRatings([restaurant]))[0]);
};
export const getRestaurantAvailability = async (req: Request, res: Response): Promise<void> => {
  const id = objectId(req.params.id);
  const date = bookingDate(req.query.date);
  const restaurant = await Restaurant.findOne({ _id:id, status:"approved", ...sameWorld(await sessionUser(req)) });
  if (!restaurant) throw new HttpError(404, "Restaurant not found");
  const { all } = await seatings([restaurant._id as Types.ObjectId], date);
  res.json(restaurant.availableSlots.map(time => {
    // With a floor plan this is the largest party that still fits, not a count of loose chairs.
    const availableSeats = largestParty(restaurant, all, date, time);
    return { time, availableSeats, isAvailable:availableSeats > 0 && isFutureSlot(date, time) };
  }));
};
