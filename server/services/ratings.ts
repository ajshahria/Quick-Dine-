import type { Types } from "mongoose";
import type { IRestaurant } from "../models/Restaurant.js";
import { Review } from "../models/Review.js";
// Older records carry sample ratings that no diner gave. Public responses show
// only what the stored reviews support, with 0 when there are none.
export async function reviewStats(restaurants?: Types.ObjectId[]) {
  const rows = await Review.aggregate<{ _id:Types.ObjectId; avg:number; count:number }>([
    ...(restaurants ? [{ $match:{ restaurant:{ $in:restaurants } } }] : []),
    { $group:{ _id:"$restaurant", avg:{ $avg:"$rating" }, count:{ $sum:1 } } },
  ]);
  return new Map(rows.map(r => [r._id.toString(), { rating:Math.round(r.avg * 10) / 10, reviewCount:r.count }]));
}
export async function withRatings(restaurants: IRestaurant[]) {
  const stats = await reviewStats(restaurants.map(r => r._id as Types.ObjectId));
  return restaurants.map(r => ({ ...r.toJSON(), ...(stats.get(r.id) || { rating:0, reviewCount:0 }) }));
}
