import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { User } from "../dist/models/User.js";
import { Restaurant } from "../dist/models/Restaurant.js";
import { Booking } from "../dist/models/Booking.js";
import { AuthSession } from "../dist/models/AuthSession.js";
import { Review } from "../dist/models/Review.js";
import { WaitlistEntry } from "../dist/models/WaitlistEntry.js";
import { PasswordReset } from "../dist/models/PasswordReset.js";
import { PendingSignup } from "../dist/models/PendingSignup.js";
import { DemoState } from "../dist/models/DemoState.js";
import { today } from "../dist/lib/validation.js";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-only-secret-with-at-least-32-characters";
process.env.FRONTEND_ORIGINS = "http://localhost:5173";
const models = [User, Restaurant, Booking, AuthSession, Review, WaitlistEntry, DemoState, PasswordReset, PendingSignup];
let repl;
export const contact = {name:"Booking Guest", email:"guest@example.test", phone:"+8801712345678"};
export const day = (offset = 1) => today(new Date(Date.now() + offset * 86400000));
export const utc = value => new Date(`${value}T00:00:00Z`);
export async function start() {
  repl = await MongoMemoryReplSet.create({ replSet:{ count:1, storageEngine:"wiredTiger" }, binary:{ version:"7.0.14" } });
  process.env.MONGODB_URI = repl.getUri("quickdine_isolated_tests");
  await mongoose.connect(process.env.MONGODB_URI);
  await Promise.all(models.map(m => m.init()));
}
export async function stop() { await mongoose.disconnect(); if (repl) await repl.stop(); }
// The URI above is created by this process; never read a developer/production .env.
export const clear = () => Promise.all(models.map(m => m.deleteMany({})));
export async function client(app, user) {
  const agent = request.agent(app);
  const csrf = (await agent.get("/api/auth/csrf").expect(200)).body.csrfToken;
  if (user) {
    const jti = randomUUID();
    await AuthSession.create({_id:jti,user:user._id,expiresAt:new Date(Date.now()+3600000)});
    agent.jar.setCookie(`qd_session=${jwt.sign({}, process.env.JWT_SECRET, {subject:user.id,jwtid:jti,expiresIn:3600,issuer:"quickdine",audience:"quickdine-web"})}; Path=/`, "127.0.0.1", "/");
  }
  const upload = (method,path) => agent[method](path).set("X-CSRF-Token",csrf).set("Origin","http://localhost:5173");
  return { get:path => agent.get(path), upload, send:(method,path,body) => upload(method,path).send(body) };
}
