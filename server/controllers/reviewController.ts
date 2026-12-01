import { Request, Response } from "express";
import { AuthRequest } from "../middlewares/auth.js";
import { Booking } from "../models/Booking.js";
import { Restaurant } from "../models/Restaurant.js";
import { Review } from "../models/Review.js";
import { objectId } from "../lib/validation.js";
import { HttpError } from "../lib/errors.js";
import { lockRestaurant, transaction } from "../services/reservations.js";

function pageParam(value: unknown, fallback: number, max: number): number {
  if (value === undefined) return fallback;
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1 || n > max) throw new HttpError(400, `Paging values must be integers between 1 and ${max}`);
  return n;
}

export const createReview = async (req: AuthRequest, res: Response): Promise<void> => {
  const restaurantId = objectId(req.params.id);
  const bookingId = objectId(req.body.bookingId);
  const { rating, comment } = req.body;
  if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) throw new HttpError(400, "Rating must be a whole number from 1 to 5");
  if (comment !== undefined && (typeof comment !== "string" || comment.trim().length > 1000)) throw new HttpError(400, "Comment must be at most 1000 characters");
  const review = await transaction(async session => {
    // Same restaurant lock as reservations, so concurrent reviews cannot race the rating recalculation.
    const restaurant = await lockRestaurant(restaurantId, session);
    const booking = await Booking.findOne({ _id:bookingId, user:req.user!._id, restaurant:restaurantId }).session(session);
    if (!booking || booking.status !== "completed") throw new HttpError(403, "You can only review your own completed visits");
    if (await Review.exists({ booking:bookingId }).session(session)) throw new HttpError(409, "You have already reviewed this visit");
    const [created] = await Review.create([{ restaurant:restaurantId, user:req.user!._id, booking:bookingId, rating, comment:comment?.trim() || undefined }], { session });
    const [stats] = await Review.aggregate([{ $match:{ restaurant:restaurant._id } }, { $group:{ _id:null, avg:{ $avg:"$rating" }, count:{ $sum:1 } } }]).session(session);
    await Restaurant.updateOne({ _id:restaurantId }, { $set:{ rating:Math.round(stats.avg * 10) / 10, reviewCount:stats.count } }, { session });
    return created;
  });
  res.status(201).json(await review.populate("user", "name"));
};

export const getReviews = async (req: Request, res: Response): Promise<void> => {
  const restaurantId = objectId(req.params.id);
  const page = pageParam(req.query.page, 1, 10000);
  const limit = pageParam(req.query.limit, 10, 50);
  if (!(await Restaurant.exists({ _id:restaurantId, status:"approved" }))) throw new HttpError(404, "Restaurant not found");
  const [items, total] = await Promise.all([
    Review.find({ restaurant:restaurantId }).populate("user", "name").sort({ createdAt:-1 }).skip((page - 1) * limit).limit(limit),
    Review.countDocuments({ restaurant:restaurantId }),
  ]);
  res.json({ items, total, page });
};
