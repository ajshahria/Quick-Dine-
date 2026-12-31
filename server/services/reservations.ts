import mongoose, { type ClientSession, type Types } from "mongoose";
import { Restaurant, type IRestaurant } from "../models/Restaurant.js";
import { Booking, type IBooking } from "../models/Booking.js";
import { WaitlistEntry } from "../models/WaitlistEntry.js";
import type { IUser } from "../models/User.js";
import { HttpError } from "../lib/errors.js";
import { isFutureSlot, slot, today } from "../lib/validation.js";
import { DEFAULT_DINING_MINUTES, largestParty, replan, seat, type Seating, type Table } from "./tables.js";
import { announce } from "./events.js";

const DAY = 86400000;
export const OFFER_MINUTES = 30;
// Demo accounts and demo restaurants form a closed world: neither side sees the other.
export const sameWorld = (user?: Pick<IUser, "isDemo"> | null) => ({ isDemo:user?.isDemo ? true : { $ne:true } });

// Every capacity-affecting write takes the same document lock. A real write
// forces concurrent transactions to retry against a fresh committed snapshot.
export async function lockRestaurant(id: string, session: ClientSession) {
  const restaurant = await Restaurant.findOneAndUpdate({ _id: id }, { $inc: { bookingRevision: 1 } }, { returnDocument:"after", session });
  if (!restaurant) throw new HttpError(404, "Restaurant not found");
  return restaurant;
}
export async function transaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  return mongoose.connection.transaction(work);
}
// Confirmed bookings plus waitlist offers that still hold seats. The neighbouring
// days are included because a late sitting can run past midnight.
export async function seatings(restaurants: Types.ObjectId[], date: Date, options: { session?:ClientSession; ignoreUser?:string } = {}) {
  const near = { restaurant:{ $in:restaurants }, date:{ $gte:new Date(date.getTime() - DAY), $lte:new Date(date.getTime() + DAY) } };
  // Sequential on purpose: one transaction cannot run operations in parallel.
  const bookings = await Booking.find({ ...near, status:"confirmed" }).session(options.session ?? null);
  const offers = await WaitlistEntry.find({ ...near, status:"offered", expiresAt:{ $gt:new Date() }, ...(options.ignoreUser ? { user:{ $ne:options.ignoreUser } } : {}) }).session(options.session ?? null);
  return { bookings, offers, all:[...bookings, ...offers] as (Seating & { restaurant:Types.ObjectId })[] };
}
// Offers released seats to waiting diners, oldest first. A party that does not
// fit is skipped, so a large party cannot block a smaller one behind it.
export async function offerSeats(restaurant: IRestaurant, session: ClientSession, date?: Date) {
  if (restaurant.status !== "approved") return;
  const waiting = await WaitlistEntry.find({
    restaurant:restaurant._id, status:"waiting",
    date:date ? { $gte:new Date(date.getTime() - DAY), $lte:new Date(date.getTime() + DAY) } : { $gte:new Date(`${today()}T00:00:00.000Z`) },
  }).sort({ createdAt:1, _id:1 }).session(session);
  for (const entry of waiting) {
    if (!restaurant.availableSlots.includes(entry.time) || !isFutureSlot(entry.date, entry.time)) continue;
    const { all } = await seatings([restaurant._id as Types.ObjectId], entry.date, { session });
    const tables = seat(restaurant, all, entry.date, entry.time, entry.guests);
    if (!tables) continue;
    entry.set({ status:"offered", tables, durationMinutes:restaurant.diningMinutes, expiresAt:new Date(Date.now() + OFFER_MINUTES * 60000) });
    await entry.save({ session });
  }
}
function assertFits(restaurant: IRestaurant, taken: Seating[], date: Date, time: string, guests: number): string[] {
  const tables = seat(restaurant, taken, date, time, guests);
  if (tables) return tables;
  const most = largestParty(restaurant, taken, date, time);
  throw new HttpError(409, restaurant.tables.length
    ? most ? `No table for ${guests} at this time; the largest party we can seat is ${most}` : "All tables are taken at this time"
    : `Only ${most} seats are available for this time slot`);
}
interface Request { date:Date; time:unknown; guests:number }
export async function reserve(user: IUser, restaurantId: string, request: Request & Pick<IBooking, "contact" | "occasion" | "specialRequests">) {
  const { date, guests } = request;
  const booking = await transaction(async session => {
    const restaurant = await lockRestaurant(restaurantId, session);
    if (!!restaurant.isDemo !== !!user.isDemo) throw new HttpError(404, "Restaurant not found");
    if (restaurant.status !== "approved") throw new HttpError(409, "Reservations are not open for this restaurant yet");
    const time = slot(request.time, restaurant.availableSlots, date);
    const { bookings, all } = await seatings([restaurant._id as Types.ObjectId], date, { session, ignoreUser:user.id });
    assertNoDuplicate(bookings, user.id, date, time);
    const tables = assertFits(restaurant, all, date, time, guests);
    const [created] = await Booking.create([{ ...request, time, user:user._id, restaurant:restaurantId, tables, durationMinutes:restaurant.diningMinutes, status:"confirmed" }], { session });
    await WaitlistEntry.updateMany({ user:user._id, restaurant:restaurantId, date, time, status:{ $in:["waiting", "offered"] } }, { $set:{ status:"booked" } }, { session });
    // Booking a smaller party than the offer can leave seats for someone else.
    await offerSeats(restaurant, session, date);
    return created;
  });
  announce(restaurantId);
  return booking;
}
function assertNoDuplicate(bookings: IBooking[], user: string, date: Date, time: string) {
  if (bookings.some(b => b.user.toString() === user && b.time === time && b.date.getTime() === date.getTime())) throw new HttpError(409, "You already have a reservation at this restaurant for this time; change or cancel it instead");
}
export async function rescheduleBooking(id: string, user: IUser, request: Request) {
  const { date, guests } = request;
  const booking = await transaction(async session => {
    const current = await Booking.findById(id).session(session);
    if (!current) throw new HttpError(404, "Booking not found");
    const restaurant = await lockRestaurant(current.restaurant.toString(), session);
    if (current.user.toString() !== user.id) throw new HttpError(403, "Not authorized to manage this booking");
    if (current.status !== "confirmed" || !isFutureSlot(current.date, current.time)) throw new HttpError(409, "Only upcoming confirmed bookings can be changed");
    if (restaurant.status !== "approved") throw new HttpError(409, "Reservations are not open for this restaurant yet");
    const time = slot(request.time, restaurant.availableSlots, date);
    const { bookings, offers } = await seatings([restaurant._id as Types.ObjectId], date, { session, ignoreUser:user.id });
    const others = bookings.filter(b => b.id !== current.id);
    assertNoDuplicate(others, user.id, date, time);
    const tables = assertFits(restaurant, [...others, ...offers], date, time, guests);
    const released = current.date;
    current.set({ date, time, guests, tables, durationMinutes:restaurant.diningMinutes });
    await current.save({ session });
    await WaitlistEntry.updateMany({ user:user._id, restaurant:restaurant._id, date, time, status:{ $in:["waiting", "offered"] } }, { $set:{ status:"booked" } }, { session });
    await offerSeats(restaurant, session, released);
    return current;
  });
  announce(booking.restaurant.toString());
  return booking;
}
export async function changeBookingStatus(id: string, actor: string, status: "cancelled" | "completed" | "confirmed", owner = false) {
  const booking = await transaction(async session => {
    const initial = await Booking.findById(id).session(session);
    if (!initial) throw new HttpError(404, "Booking not found");
    const restaurant = await lockRestaurant(initial.restaurant.toString(), session);
    if (owner ? restaurant.owner.toString() !== actor : initial.user.toString() !== actor) throw new HttpError(403, "Not authorized to manage this booking");
    if (initial.status === status) return initial;
    if (initial.status !== "confirmed" || status === "confirmed") throw new HttpError(409, "Only confirmed bookings can be cancelled or completed; create a new reservation instead");
    initial.status = status;
    await initial.save({ session });
    await offerSeats(restaurant, session, initial.date);
    return initial;
  });
  announce(booking.restaurant.toString());
  return booking;
}
export async function joinWaitlist(user: IUser, restaurantId: string, request: Request) {
  const { date, guests } = request;
  return transaction(async session => {
    const restaurant = await lockRestaurant(restaurantId, session);
    if (!!restaurant.isDemo !== !!user.isDemo) throw new HttpError(404, "Restaurant not found");
    if (restaurant.status !== "approved") throw new HttpError(409, "Reservations are not open for this restaurant yet");
    const time = slot(request.time, restaurant.availableSlots, date);
    const { bookings, all } = await seatings([restaurant._id as Types.ObjectId], date, { session });
    assertNoDuplicate(bookings, user.id, date, time);
    if (await WaitlistEntry.exists({ user:user._id, restaurant:restaurantId, date, time, $or:[{ status:"waiting" }, { status:"offered", expiresAt:{ $gt:new Date() } }] }).session(session)) throw new HttpError(409, "You are already on the waitlist for this time");
    if (guests > largestParty(restaurant, [], date, time)) throw new HttpError(409, "This restaurant cannot seat a party of this size");
    if (seat(restaurant, all, date, time, guests)) throw new HttpError(409, "Seats are available at this time; you can book now");
    const [entry] = await WaitlistEntry.create([{ user:user._id, restaurant:restaurantId, date, time, guests }], { session });
    return entry;
  });
}
export async function leaveWaitlist(id: string, user: IUser) {
  await transaction(async session => {
    const entry = await WaitlistEntry.findOne({ _id:id, user:user._id }).session(session);
    if (!entry) throw new HttpError(404, "Waitlist entry not found");
    const restaurant = await lockRestaurant(entry.restaurant.toString(), session);
    await WaitlistEntry.deleteOne({ _id:id }, { session });
    if (entry.status === "offered") await offerSeats(restaurant, session, entry.date);
  });
}
// Passes unused offers to the next diner. Safe to run from several processes,
// because each restaurant is handled under its own lock.
export async function expireOffers() {
  const due = await WaitlistEntry.find({ status:"offered", expiresAt:{ $lte:new Date() } }).distinct("restaurant");
  for (const id of due) await transaction(async session => {
    const restaurant = await lockRestaurant(id.toString(), session);
    await WaitlistEntry.updateMany({ restaurant:id, status:"offered", expiresAt:{ $lte:new Date() } }, { $set:{ status:"expired" } }, { session });
    await offerSeats(restaurant, session);
  });
}
export async function saveTables(ownerId: string, tables: Table[], diningMinutes = DEFAULT_DINING_MINUTES) {
  const found = await Restaurant.findOne({ owner:ownerId });
  if (!found) throw new HttpError(404, "Restaurant profile not found");
  const updated = await transaction(async session => {
    const restaurant = await lockRestaurant(found.id, session);
    const upcoming = await Booking.find({ restaurant:restaurant._id, status:"confirmed", date:{ $gte:new Date(new Date(`${today()}T00:00:00.000Z`).getTime() - DAY) } }).session(session);
    restaurant.set({ tables, diningMinutes, totalSeats:tables.reduce((sum, t) => sum + t.seats, 0) });
    const plan = replan(restaurant, upcoming);
    if (!plan) throw new HttpError(409, "This floor plan cannot seat every confirmed booking; add tables or change those bookings first");
    for (const [booking, labels] of plan) { booking.tables = labels; await booking.save({ session }); }
    await restaurant.save({ session });
    // Held seats refer to the old plan, so return those diners to the queue and offer again.
    await WaitlistEntry.updateMany({ restaurant:restaurant._id, status:"offered", expiresAt:{ $gt:new Date() } }, { $set:{ status:"waiting", tables:[] }, $unset:{ expiresAt:1 } }, { session });
    await offerSeats(restaurant, session);
    return restaurant;
  });
  announce(found.id);
  return updated;
}
