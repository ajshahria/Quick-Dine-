import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.js";
import { Restaurant } from "../models/Restaurant.js";
import { v2 as cloudinary } from "cloudinary";
import { Booking } from "../models/Booking.js";
import { bookingDate, configuredSlots, objectId, positiveInteger, text, today } from "../lib/validation.js";
import { HttpError } from "../lib/errors.js";
import { changeBookingStatus, lockRestaurant, offerSeats, saveTables, transaction } from "../services/reservations.js";
import { announce, subscribe } from "../services/events.js";
import { MAX_GROUP_TABLES, startMinute, type Table } from "../services/tables.js";

// Trust the file's own signature, not the name or type the browser sent.
const isImage = (b: Buffer) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
  || b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  || (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP");
function checkUpload(req: AuthRequest) {
  if (!req.file) return;
  if (req.user!.isDemo) throw new HttpError(403, "Image upload is turned off in the demo");
  if (!isImage(req.file.buffer)) throw new HttpError(400, "Upload a JPEG, PNG or WebP image");
}
const uploadImage = (buffer: Buffer): Promise<string> => new Promise((resolve, reject) => {
  const stream = cloudinary.uploader.upload_stream({ folder:"QuickDine" }, (error, result) => {
    if (error || !result) reject(new HttpError(502, "Image upload failed")); else resolve(result.secure_url);
  });
  stream.end(buffer);
});
function profile(body: Record<string, unknown>, partial = false) {
  const result: Record<string, unknown> = {};
  for (const field of ["name", "description", "cuisine", "priceRange", "location", "address", "chef"]) {
    if (!partial || body[field] !== undefined) result[field] = text(body[field], field, field === "description" ? 5000 : 200);
  }
  if (result.priceRange && !["$", "$$", "$$$", "$$$$"].includes(result.priceRange as string)) throw new HttpError(400, "Invalid price range");
  if (body.totalSeats !== undefined || !partial) {
    const raw = body.totalSeats === undefined ? 20 : body.totalSeats;
    const number = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : raw;
    result.totalSeats = positiveInteger(number, "Seat capacity");
  }
  if (body.availableSlots !== undefined || !partial) result.availableSlots = configuredSlots(body.availableSlots ?? ["17:00", "18:00", "19:00", "20:00", "21:00"]);
  if (body.tags !== undefined) {
    const tags = typeof body.tags === "string" ? body.tags.split(",").map(t => t.trim()).filter(Boolean) : body.tags;
    if (!Array.isArray(tags) || tags.length > 20) throw new HttpError(400, "Provide up to 20 tags");
    result.tags = tags.map(t => text(t, "Tag", 50));
  }
  return result;
}
export const getOwnerRestaurant = async (req: AuthRequest, res: Response): Promise<void> => {
  res.json(await Restaurant.findOne({ owner:req.user!._id }));
};
export const createOwnerRestaurant = async (req: AuthRequest, res: Response): Promise<void> => {
  if (await Restaurant.exists({ owner:req.user!._id })) throw new HttpError(409, "You already have a restaurant registered");
  const data = profile(req.body);
  const slug = (data.name as string).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "");
  if (!slug) throw new HttpError(400, "Name must contain at least one English letter or number");
  checkUpload(req);
  const image = req.file ? await uploadImage(req.file.buffer) : "";
  res.status(201).json(await Restaurant.create({ ...data, slug, image, owner:req.user!._id, status:"pending", isDemo:!!req.user!.isDemo }));
};
export const updateOwnerRestaurant = async (req: AuthRequest, res: Response): Promise<void> => {
  const found = await Restaurant.findOne({ owner:req.user!._id });
  if (!found) throw new HttpError(404, "Restaurant profile not found");
  const data = profile(req.body, true);
  checkUpload(req);
  if (req.file) data.image = await uploadImage(req.file.buffer);
  const updated = await transaction(async session => {
    const restaurant = await lockRestaurant(found._id.toString(), session);
    const active = await Booking.find({ restaurant:restaurant._id, status:"confirmed", date:{ $gte:new Date(`${today()}T00:00:00.000Z`) } }).session(session);
    const totals = new Map<string, number>();
    for (const booking of active) {
      const key = `${booking.date.toISOString()}|${booking.time}`;
      totals.set(key, (totals.get(key) || 0) + booking.guests);
      if (data.availableSlots && !(data.availableSlots as string[]).includes(booking.time)) throw new HttpError(409, "Cannot remove a slot with confirmed bookings");
    }
    if (data.totalSeats !== undefined && [...totals.values()].some(total => total > Number(data.totalSeats))) throw new HttpError(409, "Capacity cannot be lower than confirmed reservations");
    if (restaurant.tables.length && data.totalSeats !== undefined && data.totalSeats !== restaurant.totalSeats) throw new HttpError(409, "Seat capacity comes from the floor plan; edit the tables instead");
    restaurant.set(data);
    await restaurant.save({ session });
    await offerSeats(restaurant, session);
    return restaurant;
  });
  announce(found.id);
  res.json(updated);
};
export const getOwnerBookings = async (req: AuthRequest, res: Response): Promise<void> => {
  const restaurant = await Restaurant.findOne({ owner:req.user!._id });
  if (!restaurant) throw new HttpError(404, "Restaurant profile not found");
  res.json(await Booking.find({ restaurant:restaurant._id }).populate("user", "name email phone").sort({ date:-1, time:-1 }));
};
export const updateBookingStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  const status = req.body.status;
  if (!["confirmed", "cancelled", "completed"].includes(status)) throw new HttpError(400, "Invalid booking status");
  res.json(await changeBookingStatus(objectId(req.params.id), req.user!._id.toString(), status, true));
};
export const ANALYTICS_DAYS = 30;
const round1 = (n: number) => Math.round(n * 10) / 10;
export const getOwnerAnalytics = async (req: AuthRequest, res: Response): Promise<void> => {
  const restaurant = await Restaurant.findOne({ owner:req.user!._id });
  if (!restaurant) throw new HttpError(404, "Restaurant profile not found");
  // Dining dates are stored as UTC midnight of the Asia/Dhaka calendar day.
  const to = new Date(`${today()}T00:00:00.000Z`);
  const from = new Date(to.getTime() - (ANALYTICS_DAYS - 1) * 86400000);
  const bookings = await Booking.find({ restaurant:restaurant._id, date:{ $gte:from, $lte:to } });
  const active = bookings.filter(b => b.status !== "cancelled");
  const cancelled = bookings.length - active.length;
  const daily = Array.from({ length:ANALYTICS_DAYS }, (_, i) => {
    const date = new Date(from.getTime() + i * 86400000).toISOString().slice(0, 10);
    const day = active.filter(b => b.date.toISOString().slice(0, 10) === date);
    return { date, bookings:day.length, guests:day.reduce((s, b) => s + b.guests, 0) };
  });
  const slotCapacity = restaurant.totalSeats * ANALYTICS_DAYS;
  const slots = restaurant.availableSlots.map(time => {
    const inSlot = active.filter(b => b.time === time);
    const guests = inSlot.reduce((s, b) => s + b.guests, 0);
    return { time, bookings:inSlot.length, guests, occupancy:round1(guests / slotCapacity * 100) };
  });
  res.json({
    from:from.toISOString().slice(0, 10), to:to.toISOString().slice(0, 10), days:ANALYTICS_DAYS, totalSeats:restaurant.totalSeats,
    totals:{
      bookings:bookings.length, guests:active.reduce((s, b) => s + b.guests, 0), cancelled,
      confirmed:bookings.filter(b => b.status === "confirmed").length, completed:bookings.filter(b => b.status === "completed").length,
      cancellationRate:bookings.length ? round1(cancelled / bookings.length * 100) : 0,
    },
    daily, slots,
  });
};
function tablePlan(value: unknown): Table[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 60) throw new HttpError(400, "Provide between 1 and 60 tables");
  const tables = value.map((raw): Table => {
    if (!raw || typeof raw !== "object") throw new HttpError(400, "Each table needs a label, seats and a position");
    const { label, seats, x, y, group } = raw as Record<string, unknown>;
    if (![x, y].every(n => typeof n === "number" && n >= 0 && n <= 100)) throw new HttpError(400, "Table positions must be between 0 and 100");
    const count = positiveInteger(seats, "Table seats");
    if (count > 30) throw new HttpError(400, "A table can have at most 30 seats");
    return { label:text(label, "Table label", 12), seats:count, x:x as number, y:y as number, ...(group ? { group:text(group, "Table group", 20) } : {}) };
  });
  if (new Set(tables.map(t => t.label)).size !== tables.length) throw new HttpError(400, "Table labels must be unique");
  for (const { group } of tables) if (group && tables.filter(t => t.group === group).length > MAX_GROUP_TABLES) throw new HttpError(400, `At most ${MAX_GROUP_TABLES} tables can share a group`);
  return tables;
}
export const updateTables = async (req: AuthRequest, res: Response): Promise<void> => {
  const minutes = req.body.diningMinutes;
  if (!Number.isInteger(minutes) || minutes < 30 || minutes > 360) throw new HttpError(400, "Meal duration must be between 30 and 360 minutes");
  res.json(await saveTables(req.user!.id, tablePlan(req.body.tables), minutes));
};
export const getFloor = async (req: AuthRequest, res: Response): Promise<void> => {
  const restaurant = await Restaurant.findOne({ owner:req.user!._id });
  if (!restaurant) throw new HttpError(404, "Restaurant profile not found");
  const date = bookingDate(req.query.date);
  const time = req.query.time;
  if (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new HttpError(400, "Time must use HH:mm");
  const now = startMinute(date, time);
  const near = { $gte:new Date(date.getTime() - 86400000), $lte:date };
  const seated = (await Booking.find({ restaurant:restaurant._id, status:"confirmed", date:near }).populate("user", "name")).filter(b => {
    const start = startMinute(b.date, b.time);
    return start <= now && now < start + (b.durationMinutes || restaurant.diningMinutes);
  });
  res.json({ diningMinutes:restaurant.diningMinutes, tables:restaurant.tables.map(({ label, seats, x, y, group }) => {
    const booking = seated.find(b => b.tables.includes(label));
    return { label, seats, x, y, group, booking:booking ? { _id:booking.id, name:booking.contact?.name || (booking.user as unknown as { name?:string } | null)?.name || "Guest", time:booking.time, guests:booking.guests, tables:booking.tables } : null };
  }) });
};
const STREAM_MINUTES = 10;
export const streamEvents = async (req: AuthRequest, res: Response): Promise<void> => {
  const restaurant = await Restaurant.findOne({ owner:req.user!._id });
  if (!restaurant) throw new HttpError(404, "Restaurant profile not found");
  res.set({ "Content-Type":"text/event-stream", "Cache-Control":"no-store", Connection:"keep-alive", "X-Accel-Buffering":"no" });
  res.write("retry: 3000\n\n");
  // The event says only that something changed. The page then reloads through the normal, checked endpoint.
  const stop = subscribe(restaurant.id, () => res.write("event: bookings\ndata: {}\n\n"));
  const heartbeat = setInterval(() => res.write(": keep-alive\n\n"), 25000);
  // Ending the stream makes the browser reconnect, which checks the session again.
  const limit = setTimeout(() => res.end(), STREAM_MINUTES * 60000);
  res.on("close", () => { stop(); clearInterval(heartbeat); clearTimeout(limit); });
};
