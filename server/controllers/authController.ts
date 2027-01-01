import { Request, Response } from "express";
import bcrypt from "bcrypt";
import { createHash, randomBytes } from "node:crypto";
import { AuthSession } from "../models/AuthSession.js";
import { PasswordReset } from "../models/PasswordReset.js";
import { PendingSignup } from "../models/PendingSignup.js";
import { User } from "../models/User.js";
import { AuthRequest } from "../middlewares/auth.js";
import { issueSession, revokeSession } from "../lib/session.js";
import { text } from "../lib/validation.js";
import { HttpError } from "../lib/errors.js";
import { demoEnabled, demoUser } from "../services/demo.js";
import { mailSettings, sendConfirmation, sendPasswordReset } from "../services/email.js";
const HOUR = 3600000;
const MAX_EMAILS = 5;
// Gmail names have 6-30 letters or digits with single dots between them. A "+" alias would allow many accounts on one mailbox.
const GMAIL = /^(?:[a-z0-9]\.?){5,29}[a-z0-9]@gmail\.com$/;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");
const liveToken = (token: unknown, message: string) => {
  if (typeof token !== "string") throw new HttpError(400, message);
  return { tokenHash:hashToken(token), expiresAt:{ $gt:new Date() } };
};
const logMailError = (error: unknown) => console.error(JSON.stringify({ level:"error", job:"email", error:String(error) }));
function newPassword(value: unknown): string {
  if (typeof value !== "string" || value.length < 8 || Buffer.byteLength(value) > 72) throw new HttpError(400, "Password must be at least 8 characters and at most 72 bytes");
  return value;
}
function credentials(body: Record<string, unknown>) {
  const email = text(body.email, "Email", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Enter a valid email");
  if (!GMAIL.test(email)) throw new HttpError(400, "Use a Gmail address (name@gmail.com)");
  return { email, password:newPassword(body.password) };
}
export const registerUser = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = credentials(req.body);
  const name = text(req.body.name, "Name");
  const phone = req.body.phone === undefined ? undefined : text(req.body.phone, "Phone", 30);
  if (phone && !/^\+?\d{11,15}$/.test(phone)) throw new HttpError(400, "Enter a phone number with 11-15 digits");
  if (await User.exists({ email })) throw new HttpError(409, "Unable to register with these details");
  mailSettings();
  if (await PendingSignup.countDocuments({ email, expiresAt:{ $gt:new Date() } }) >= MAX_EMAILS) throw new HttpError(429, "We've already sent several emails to this address; use the latest one or try again tomorrow");
  const token = newToken();
  const pending = await PendingSignup.create({ name, email, phone, password:await bcrypt.hash(password, 10), role:req.body.role === "owner" ? "owner" : "user", tokenHash:hashToken(token), expiresAt:new Date(Date.now() + 24 * HOUR) });
  try { await sendConfirmation(email, token); }
  catch (error) {
    logMailError(error);
    await pending.deleteOne();
    throw new HttpError(502, "We couldn't send the confirmation email; please try again");
  }
  res.status(202).json({ message:"Check your inbox to confirm your email" });
};
export const confirmEmail = async (req: Request, res: Response): Promise<void> => {
  const message = "This link has expired or was already used; please sign up again";
  const pending = await PendingSignup.findOne(liveToken(req.body?.token, message));
  if (!pending) throw new HttpError(400, message);
  const { name, email, phone, password, role } = pending;
  const user = await User.create({ name, email, phone:phone ?? undefined, password, role });
  await PendingSignup.deleteMany({ email });
  await revokeSession(req, res);
  await issueSession(res, user._id.toString());
  res.status(201).json(user);
};
async function emailResetLink(email: string) {
  const user = await User.findOne({ email, isDemo:{ $ne:true } });
  if (!user || await PasswordReset.countDocuments({ user:user._id, expiresAt:{ $gt:new Date() } }) >= MAX_EMAILS) return;
  const token = newToken();
  await PasswordReset.create({ user:user._id, tokenHash:hashToken(token), expiresAt:new Date(Date.now() + HOUR) });
  await sendPasswordReset(email, token);
}
export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
  const email = text(req.body?.email, "Email", 254).toLowerCase();
  mailSettings();
  // Not awaited: a slower reply for real accounts would reveal who has one.
  emailResetLink(email).catch(logMailError);
  res.status(202).json({ message:"If an account uses this email, we've sent a reset link" });
};
export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  const message = "This link has expired or was already used; please ask for a new one";
  const query = liveToken(req.body?.token, message);
  const password = await bcrypt.hash(newPassword(req.body.password), 10);
  const reset = await PasswordReset.findOneAndDelete(query);
  const user = reset && await User.findByIdAndUpdate(reset.user, { $set:{ password } }, { returnDocument:"after" });
  if (!user) throw new HttpError(400, message);
  await PasswordReset.deleteMany({ user:user._id });
  await AuthSession.deleteMany({ user:user._id });
  await revokeSession(req, res);
  await issueSession(res, user._id.toString());
  res.json(user);
};
export const loginUser = async (req: Request, res: Response): Promise<void> => {
  // Accept legacy shorter passwords on login while enforcing stronger new ones.
  const email = text(req.body.email, "Email", 254).toLowerCase();
  const password = req.body.password;
  if (typeof password !== "string" || !password || Buffer.byteLength(password) > 72) throw new HttpError(401, "Invalid email or password");
  const user = await User.findOne({ email });
  const fallback = "$2b$10$C6UzMDM.H6dfI/f/IKcEe.5vS9SE6HG89vQjV1iNF0fT1JrGWHf6u";
  const pending = user ? null : await PendingSignup.findOne({ email, expiresAt:{ $gt:new Date() } }).sort({ createdAt:-1 });
  const matches = await bcrypt.compare(password, user?.password || pending?.password || fallback);
  if (pending && matches) throw new HttpError(403, "Confirm your email first: open the link we sent you");
  if (!user || !matches) throw new HttpError(401, "Invalid email or password");
  await revokeSession(req, res);
  await issueSession(res, user._id.toString());
  res.json(user);
};
export const getMe = async (req: AuthRequest, res: Response): Promise<void> => { res.json(req.user); };
export const logoutUser = async (req: Request, res: Response): Promise<void> => {
  await revokeSession(req, res);
  res.status(204).end();
};
export const getDemo = (_req: Request, res: Response): void => { res.json({ enabled:demoEnabled() }); };
export const startDemo = async (req: Request, res: Response): Promise<void> => {
  if (!demoEnabled()) throw new HttpError(404, "Demo mode is not available");
  const role = req.body?.role;
  if (!["user", "owner", "admin"].includes(role)) throw new HttpError(400, "Choose the user, owner or admin demo");
  const user = await demoUser(role);
  await revokeSession(req, res);
  await issueSession(res, user.id);
  res.json(user);
};
