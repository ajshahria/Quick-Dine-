import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.js";
import { Booking, BOOKING_OCCASIONS } from "../models/Booking.js";
import { Review } from "../models/Review.js";
import { bookingDate, contactDetails, objectId, positiveInteger } from "../lib/validation.js";
import { HttpError } from "../lib/errors.js";
import { changeBookingStatus, reserve, rescheduleBooking } from "../services/reservations.js";

export const createBooking = async (req: AuthRequest, res: Response): Promise<void> => {
  const restaurantId = objectId(req.body.restaurantId);
  const date = bookingDate(req.body.date);
  const guests = positiveInteger(req.body.guests, "Guest count");
  const contact = contactDetails(req.body.contact);
  const { occasion, specialRequests } = req.body;
  if (occasion !== undefined && occasion !== "" && !BOOKING_OCCASIONS.includes(occasion)) throw new HttpError(400, "Please provide a valid occasion");
  if (specialRequests !== undefined && (typeof specialRequests !== "string" || specialRequests.length > 1000)) throw new HttpError(400, "Special requests must be at most 1000 characters");
  const booking = await reserve(req.user!, restaurantId, { date, time:req.body.time, guests, contact, occasion:occasion || undefined, specialRequests:specialRequests?.trim() || undefined });
  res.status(201).json(await booking.populate("restaurant", "name location image address"));
};
export const getMyBookings = async (req: AuthRequest, res: Response): Promise<void> => {
  const [bookings, reviewed] = await Promise.all([
    Booking.find({ user:req.user!._id }).populate("restaurant", "name location image address slug").sort({ date:-1, time:-1 }),
    Review.find({ user:req.user!._id }).distinct("booking"),
  ]);
  const reviewedIds = new Set(reviewed.map(String));
  res.json(bookings.map(b => ({ ...b.toJSON(), reviewed:reviewedIds.has(b.id) })));
};
export const cancelBooking = async (req: AuthRequest, res: Response): Promise<void> => {
  const booking = await changeBookingStatus(objectId(req.params.id), req.user!._id.toString(), "cancelled");
  res.json(await booking.populate("restaurant", "name location image address"));
};
export const reschedule = async (req: AuthRequest, res: Response): Promise<void> => {
  const booking = await rescheduleBooking(objectId(req.params.id), req.user!, {
    date:bookingDate(req.body.date), time:req.body.time, guests:positiveInteger(req.body.guests, "Guest count"),
  });
  res.json(await booking.populate("restaurant", "name location image address slug"));
};
