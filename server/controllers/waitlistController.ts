import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.js";
import { WaitlistEntry } from "../models/WaitlistEntry.js";
import { bookingDate, objectId, positiveInteger, today } from "../lib/validation.js";
import { joinWaitlist, leaveWaitlist } from "../services/reservations.js";

export const createEntry = async (req: AuthRequest, res: Response): Promise<void> => {
  const entry = await joinWaitlist(req.user!, objectId(req.body.restaurantId), {
    date:bookingDate(req.body.date), time:req.body.time, guests:positiveInteger(req.body.guests, "Guest count"),
  });
  res.status(201).json(await entry.populate("restaurant", "name slug location image"));
};
export const getMyEntries = async (req: AuthRequest, res: Response): Promise<void> => {
  res.json(await WaitlistEntry.find({
    user:req.user!._id, date:{ $gte:new Date(`${today()}T00:00:00.000Z`) },
    $or:[{ status:"waiting" }, { status:"offered", expiresAt:{ $gt:new Date() } }],
  }).populate("restaurant", "name slug location image").sort({ date:1, time:1 }));
};
export const deleteEntry = async (req: AuthRequest, res: Response): Promise<void> => {
  await leaveWaitlist(objectId(req.params.id), req.user!);
  res.status(204).end();
};
