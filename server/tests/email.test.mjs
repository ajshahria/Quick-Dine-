import { beforeAll, afterAll, beforeEach, describe, test, expect, jest } from "@jest/globals";
import bcrypt from "bcrypt";
import nodemailer from "nodemailer";
import { createApp } from "../dist/app.js";
import { AuthSession } from "../dist/models/AuthSession.js";
import { PasswordReset } from "../dist/models/PasswordReset.js";
import { PendingSignup } from "../dist/models/PendingSignup.js";
import { User } from "../dist/models/User.js";
import { clear, client, start, stop } from "./helpers.mjs";

const SMTP = { SMTP_HOST:"smtp.example.test", SMTP_PORT:"2525", SMTP_USER:"login", SMTP_PASS:"test-key", EMAIL_FROM:"QuickDine <sender@example.test>" };
const signup = { name:"New Person", email:"new.person@gmail.com", password:"Password123!" };
let app, sent, sendMail, createTransport, ip = 0;
beforeAll(start);
afterAll(stop);
beforeEach(async () => {
  await clear();
  Object.assign(process.env, SMTP);
  sent = [];
  sendMail = jest.fn(async mail => { sent.push(mail); });
  createTransport = jest.spyOn(nodemailer, "createTransport").mockReturnValue({ sendMail });
  app = createApp();
});
// Each visitor gets an address of its own, so tests do not share a rate limit.
async function visitor(user) {
  const c = await client(app, user);
  const address = `10.0.0.${++ip}`;
  return { get:c.get, post:(path, body) => c.send("post", `/api/auth/${path}`, body).set("X-Forwarded-For", address) };
}
const token = mail => new URL(mail.text.match(/https?:\S+/)[0]).searchParams.get("token");
async function mails(count) {
  for (let i = 0; i < 100 && sent.length < count; i++) await new Promise(done => setTimeout(done, 20));
  expect(sent).toHaveLength(count);
  return sent;
}
// Long enough for an unwanted email to have been sent.
const settle = () => new Promise(done => setTimeout(done, 300));
const account = async (fields = {}) => User.create({ name:"Old Person", email:"old@example.test", password:await bcrypt.hash("OldPassword1!", 4), ...fields });

describe("sign-up confirmation", () => {
  test("creates no account or session until the emailed link is confirmed", async () => {
    const c = await visitor();
    const r = await c.post("register", { ...signup, email:" New.Person@GMAIL.com ", role:"admin" }).expect(202);
    expect(JSON.stringify(r.body)).not.toContain(token(sent[0]));
    expect(r.headers["set-cookie"] ?? []).toEqual([]);
    await c.get("/api/auth/me").expect(401);
    expect(await User.countDocuments()).toBe(0);
    expect(sent[0]).toMatchObject({ to:signup.email, from:SMTP.EMAIL_FROM });
    expect(sent[0].text).toContain("http://localhost:5173/confirm-email?token=");
    expect(sent[0].html).toContain(token(sent[0]));
    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({ host:SMTP.SMTP_HOST, port:2525, secure:false, requireTLS:true }));
    expect(JSON.stringify(await PendingSignup.find().lean())).not.toContain(token(sent[0]));

    const confirmed = await c.post("confirm-email", { token:token(sent[0]) }).expect(201);
    expect(confirmed.body).toMatchObject({ email:signup.email, role:"user" });
    expect(confirmed.body.password).toBeUndefined();
    const cookies = confirmed.headers["set-cookie"].join(";");
    expect(cookies).toContain("HttpOnly");
    expect(cookies).toContain("SameSite=Lax");
    await c.get("/api/auth/me").expect(200);
    await c.post("confirm-email", { token:token(sent[0]) }).expect(400);
    await c.post("login", { email:signup.email, password:signup.password }).expect(200);
  });
  test("keeps the owner choice", async () => {
    const c = await visitor();
    await c.post("register", { ...signup, role:"owner" }).expect(202);
    expect((await c.post("confirm-email", { token:token(sent[0]) }).expect(201)).body.role).toBe("owner");
  });
  test("never puts the chosen name in the email", async () => {
    await (await visitor()).post("register", { ...signup, name:"Visit http://spam.example" }).expect(202);
    expect(JSON.stringify(sent[0])).not.toContain("spam.example");
  });
  test.each(["a@outlook.com", "person+1@gmail.com", "short@gmail.com", "two..dots@gmail.com", ".leading@gmail.com", "trailing.@gmail.com", "person@gmail.com.example.test", "person@notgmail.com", `${"a".repeat(31)}@gmail.com`])("refuses %s", async email => {
    const r = await (await visitor()).post("register", { ...signup, email }).expect(400);
    expect(r.body.message).toContain("Gmail");
    expect(sent).toHaveLength(0);
  });
  test("an address that already has an account is refused", async () => {
    await account({ email:signup.email });
    await (await visitor()).post("register", signup).expect(409);
    expect(sent).toHaveLength(0);
  });
  test("two clicks at once create one account", async () => {
    const c = await visitor();
    await c.post("register", signup).expect(202);
    const body = { token:token(sent[0]) };
    const results = await Promise.all([c.post("confirm-email", body), c.post("confirm-email", body)]);
    expect(results.filter(r => r.status === 201)).toHaveLength(1);
    expect(await User.countDocuments()).toBe(1);
  });
  test("expired and malformed links are refused", async () => {
    const c = await visitor();
    await c.post("register", signup).expect(202);
    await PendingSignup.updateMany({}, { $set:{ expiresAt:new Date(0) } });
    for (const bad of [token(sent[0]), "wrong", undefined, { $ne:null }]) await c.post("confirm-email", { token:bad }).expect(400);
    expect(await User.countDocuments()).toBe(0);
  });
  test("sign-in before confirming explains itself only to the right password", async () => {
    const c = await visitor();
    await c.post("register", signup).expect(202);
    expect((await c.post("login", { email:signup.email, password:signup.password }).expect(403)).body.message).toContain("Confirm your email");
    expect((await c.post("login", { email:signup.email, password:"WrongPassword" }).expect(401)).body.message).toBe("Invalid email or password");
  });
  test("a failed send keeps nothing and says so", async () => {
    sendMail.mockRejectedValue(new Error("refused"));
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    expect((await (await visitor()).post("register", signup).expect(502)).body.message).toContain("couldn't send");
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
    expect(await PendingSignup.countDocuments()).toBe(0);
  });
  test("missing mail settings stop sign-up and resets", async () => {
    delete process.env.SMTP_PASS;
    const c = await visitor();
    await c.post("register", signup).expect(503);
    await c.post("forgot-password", { email:signup.email }).expect(503);
    expect(await PendingSignup.countDocuments()).toBe(0);
  });
  test("one address gets at most five emails a day", async () => {
    const c = await visitor();
    for (let i = 0; i < 5; i++) await c.post("register", signup).expect(202);
    await c.post("register", signup).expect(429);
    expect(sent).toHaveLength(5);
  });
});

describe("forgotten password", () => {
  test("replies the same way to everyone but emails only real accounts", async () => {
    await account();
    await account({ email:"diner@demo.invalid", isDemo:true });
    const c = await visitor();
    const known = await c.post("forgot-password", { email:" OLD@example.test " }).expect(202);
    await mails(1);
    for (const email of ["missing@gmail.com", "diner@demo.invalid"]) expect((await c.post("forgot-password", { email }).expect(202)).body).toEqual(known.body);
    await settle();
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("old@example.test");
    expect(sent[0].text).toContain("http://localhost:5173/reset-password?token=");
    expect(JSON.stringify(await PasswordReset.find().lean())).not.toContain(token(sent[0]));
  });
  test("a link sets the password once and signs out other devices", async () => {
    const user = await account();
    const other = await visitor(user);
    await other.get("/api/auth/me").expect(200);
    const c = await visitor();
    for (let i = 1; i <= 2; i++) { await c.post("forgot-password", { email:user.email }).expect(202); await mails(i); }
    const [first, second] = sent.map(token);
    await c.post("reset-password", { token:first, password:"short" }).expect(400);
    const r = await c.post("reset-password", { token:first, password:"NewPassword1!" }).expect(200);
    expect(r.body).toMatchObject({ email:user.email });
    expect(r.body.password).toBeUndefined();
    await c.get("/api/auth/me").expect(200);
    await other.get("/api/auth/me").expect(401);
    for (const used of [first, second]) await c.post("reset-password", { token:used, password:"Another123!" }).expect(400);
    await c.post("login", { email:user.email, password:"OldPassword1!" }).expect(401);
    await c.post("login", { email:user.email, password:"NewPassword1!" }).expect(200);
  });
  test("expired and malformed links are refused", async () => {
    const user = await account();
    const c = await visitor();
    await c.post("forgot-password", { email:user.email }).expect(202);
    await mails(1);
    await PasswordReset.updateMany({}, { $set:{ expiresAt:new Date(0) } });
    for (const bad of [token(sent[0]), "wrong", undefined, { $ne:null }]) await c.post("reset-password", { token:bad, password:"NewPassword1!" }).expect(400);
    await c.post("login", { email:user.email, password:"OldPassword1!" }).expect(200);
    expect(await AuthSession.countDocuments()).toBe(1);
  });
  test("one account gets at most five emails an hour", async () => {
    await account();
    const c = await visitor();
    for (let i = 1; i <= 5; i++) { await c.post("forgot-password", { email:"old@example.test" }).expect(202); await mails(i); }
    await c.post("forgot-password", { email:"old@example.test" }).expect(202);
    await settle();
    expect(sent).toHaveLength(5);
  });
  test("a failed send is logged and the reply stays the same", async () => {
    await account();
    sendMail.mockRejectedValue(new Error("refused"));
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    await (await visitor()).post("forgot-password", { email:"old@example.test" }).expect(202);
    await settle();
    expect(errors).toHaveBeenCalledWith(expect.stringContaining("refused"));
    errors.mockRestore();
  });
});
