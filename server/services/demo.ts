import bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";
import type { ClientSession, Types } from "mongoose";
import { Booking } from "../models/Booking.js";
import { DemoState } from "../models/DemoState.js";
import { Restaurant } from "../models/Restaurant.js";
import { Review } from "../models/Review.js";
import { User, type IUser } from "../models/User.js";
import { WaitlistEntry } from "../models/WaitlistEntry.js";
import { today } from "../lib/validation.js";
import { seat, type Seating, type Table } from "./tables.js";
import { transaction } from "./reservations.js";

export const DEMO_RESET_MINUTES = 60;
export const demoEnabled = () => process.env.DEMO_MODE === "true";
const DAY = 86400000;
// .invalid can never be a real mailbox.
const people = [
  { email:"diner@demo.invalid", name:"Demo Diner", role:"user" },
  { email:"owner@demo.invalid", name:"Demo Owner", role:"owner" },
  { email:"admin@demo.invalid", name:"Demo Admin", role:"admin" },
  { email:"host@demo.invalid", name:"Demo Host", role:"owner" },
  { email:"guest1@demo.invalid", name:"Nadia (sample)", role:"user" },
  { email:"guest2@demo.invalid", name:"Rafi (sample)", role:"user" },
  { email:"guest3@demo.invalid", name:"Tania (sample)", role:"user" },
] as const;
const plan: Table[] = [
  { label:"T1", seats:2, x:15, y:20 }, { label:"T2", seats:2, x:15, y:50 }, { label:"T3", seats:2, x:15, y:80 },
  { label:"T4", seats:4, x:45, y:25, group:"Middle" }, { label:"T5", seats:4, x:62, y:25, group:"Middle" },
  { label:"T6", seats:4, x:45, y:70 }, { label:"T7", seats:6, x:80, y:70 },
];
const evening = ["17:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00"];
const venue = { location:"Sylhet", exclusive:false, isDemo:true, status:"approved", diningMinutes:90, availableSlots:evening };
const venues = [
  { ...venue, slug:"demo-riverside-table", name:"Riverside Table", cuisine:"Italian", priceRange:"$$$", chef:"Sample Chef", address:"1 Demo Street, Sylhet", image:"/restaurant_3.jpg", tags:["Rooftop", "Pasta"], featured:true, tables:plan, description:"Sample restaurant with a full floor plan. Two of its tables can be joined for a party of eight." },
  { ...venue, slug:"demo-ember-room", name:"Ember Room", cuisine:"Steakhouse", priceRange:"$$$$", chef:"Sample Chef", address:"2 Demo Street, Sylhet", image:"/restaurant_1.png", tags:["Grill"], featured:true, tables:plan.slice(0, 4), description:"Sample restaurant with a small dining room that fills up quickly." },
  { ...venue, slug:"demo-garden-house", name:"Garden House", cuisine:"Vegetarian", priceRange:"$$", chef:"Sample Chef", address:"3 Demo Street, Sylhet", image:"/restaurant_6.png", tags:["Garden"], featured:true, tables:plan.slice(3), description:"Sample restaurant for larger parties." },
  { ...venue, slug:"demo-new-place", name:"New Place", cuisine:"Japanese", priceRange:"$$", chef:"Sample Chef", address:"4 Demo Street, Sylhet", image:"/restaurant_2.jpg", tags:["Sushi"], featured:false, tables:plan.slice(0, 5), status:"pending", description:"Sample restaurant waiting for approval in the admin dashboard." },
];
async function reset(session: ClientSession) {
  const users = new Map<string, Types.ObjectId>();
  for (const person of people) {
    // No one can sign in with a password: it is random and never stored elsewhere.
    const user = await User.findOneAndUpdate({ email:person.email }, { $set:{ ...person, isDemo:true }, $setOnInsert:{ password:await bcrypt.hash(randomBytes(32).toString("hex"), 4) } }, { upsert:true, returnDocument:"after", session });
    users.set(person.email, user!._id as Types.ObjectId);
  }
  const ids = await Restaurant.find({ isDemo:true }).session(session).distinct("_id");
  await Booking.deleteMany({ restaurant:{ $in:ids } }, { session });
  await Review.deleteMany({ restaurant:{ $in:ids } }, { session });
  await WaitlistEntry.deleteMany({ restaurant:{ $in:ids } }, { session });
  await Restaurant.deleteMany({ isDemo:true, slug:{ $nin:venues.map(v => v.slug) } }, { session });
  const start = new Date(`${today()}T00:00:00.000Z`).getTime();
  const guests = ["guest1@demo.invalid", "guest2@demo.invalid", "guest3@demo.invalid"].map(email => users.get(email)!);
  for (const [index, data] of venues.entries()) {
    const owner = users.get(index === 0 ? "owner@demo.invalid" : "host@demo.invalid")!;
    const totalSeats = data.tables.reduce((sum, t) => sum + t.seats, 0);
    const restaurant = await Restaurant.findOneAndUpdate({ slug:data.slug }, { $set:{ ...data, owner, totalSeats, rating:5, reviewCount:0 } }, { upsert:true, returnDocument:"after", session, runValidators:true });
    if (data.status !== "approved") continue;
    const bookings: (Seating & Record<string, unknown>)[] = [];
    const add = (user: Types.ObjectId, name: string, offset: number, time: string, party: number, status = "confirmed") => {
      const date = new Date(start + offset * DAY);
      const tables = seat({ ...data, totalSeats }, bookings, date, time, party);
      if (tables) bookings.push({ user, restaurant:restaurant!._id, date, time, guests:party, tables, durationMinutes:data.diningMinutes, status, contact:{ name, email:"sample@demo.invalid", phone:"01700000000" }, bookingId:`GR-${randomBytes(4).toString("hex").toUpperCase()}` });
    };
    // The visitor's own bookings go first, so they always get a table.
    if (index === 0) {
      add(users.get("diner@demo.invalid")!, "Demo Diner", 2, "19:00", 2);
      add(users.get("diner@demo.invalid")!, "Demo Diner", -3, "19:00", 2, "completed");
    }
    for (let day = -14; day <= 7; day++) {
      const parties = [[2, "18:00"], [4, "18:30"], [2, "19:00"], [4, "19:30"], [2, "19:30"], [6, "20:00"], [2, "20:00"], [3, "20:30"]] as const;
      parties.forEach(([party, time], i) => {
        if ((day + 20 + i + index) % 3 !== 0) add(guests[i % 3], people[4 + i % 3].name, day, time, party, day < 0 ? (day + 20 + i) % 7 === 0 ? "cancelled" : "completed" : "confirmed");
      });
    }
    // Ember Room is full tomorrow at 19:00, so the waitlist can be tried at once.
    if (index === 1) [2, 2, 2, 4].forEach((party, i) => add(guests[i % 3], people[4 + i % 3].name, 1, "19:00", party));
    const saved = await Booking.insertMany(bookings, { session });
    const reviewed = saved.filter(b => b.status === "completed" && guests.some(g => g.equals(b.user))).slice(0, 3);
    if (reviewed.length) {
      const ratings = [5, 4, 5];
      await Review.insertMany(reviewed.map((b, i) => ({ restaurant:restaurant!._id, user:b.user, booking:b._id, rating:ratings[i], comment:"Sample review for the demo." })), { session });
      const used = ratings.slice(0, reviewed.length);
      await Restaurant.updateOne({ _id:restaurant!._id }, { $set:{ rating:Math.round(used.reduce((a, b) => a + b, 0) / used.length * 10) / 10, reviewCount:used.length } }, { session });
    }
  }
}
export async function demoUser(role: IUser["role"]): Promise<IUser> {
  await transaction(async session => {
    const state = await DemoState.findById("demo").session(session);
    if (state && state.resetAt.getTime() > Date.now() - DEMO_RESET_MINUTES * 60000) return;
    // Writing the marker first makes simultaneous resets conflict, so only one runs.
    await DemoState.updateOne({ _id:"demo" }, { $set:{ resetAt:new Date() } }, { upsert:true, session });
    await reset(session);
  });
  const email = people.find(p => p.role === role)!.email;
  return (await User.findOne({ email }))!;
}
