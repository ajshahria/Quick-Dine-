import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.js";
import { Restaurant } from "../models/Restaurant.js";
import { User } from "../models/User.js";
import { Booking } from "../models/Booking.js";
import { HttpError } from "../lib/errors.js";
import { objectId } from "../lib/validation.js";
import { lockRestaurant, offerSeats, sameWorld, transaction } from "../services/reservations.js";
export const getAllRestaurants = async (req: AuthRequest, res: Response): Promise<void> => {
  res.json(await Restaurant.find(sameWorld(req.user)).populate("owner", "name email phone").sort({ createdAt:-1 }));
};
export const approveRestaurant = async (req: AuthRequest, res: Response): Promise<void> => {
  const status = req.body.status;
  if (!["approved", "rejected", "pending"].includes(status)) throw new HttpError(400, "Please provide a valid approval status");
  const id = objectId(req.params.id);
  res.json(await transaction(async session => {
    const restaurant = await lockRestaurant(id, session);
    if (!!restaurant.isDemo !== !!req.user!.isDemo) throw new HttpError(404, "Restaurant not found");
    restaurant.status = status;
    await restaurant.save({ session });
    await offerSeats(restaurant, session);
    return restaurant;
  }));
};
export const getAdminStats = async (req: AuthRequest, res: Response): Promise<void> => {
  const world = sameWorld(req.user);
  // Bookings carry no demo flag of their own; the restaurant decides.
  const demoIds = await Restaurant.find({ isDemo:true }).distinct("_id");
  const bookings = { restaurant:req.user!.isDemo ? { $in:demoIds } : { $nin:demoIds } };
  const [totalUsers, totalOwners, totalBookings, totalRestaurants, latestBookings] = await Promise.all([
    User.countDocuments({role:"user", ...world}), User.countDocuments({role:"owner", ...world}), Booking.countDocuments(bookings), Restaurant.countDocuments(world),
    Booking.find(bookings).populate("user", "name email").populate("restaurant", "name").sort({createdAt:-1}).limit(10),
  ]);
  res.json({ users:{totalUsers, totalOwners, total:totalUsers + totalOwners}, restaurants:{total:totalRestaurants}, bookings:{total:totalBookings}, latestBookings });
};
