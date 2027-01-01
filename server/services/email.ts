import nodemailer from "nodemailer";
import { HttpError } from "../lib/errors.js";
import { allowedOrigins } from "../middlewares/csrf.js";

export function mailSettings() {
  const { SMTP_HOST:host, SMTP_PORT:port, SMTP_USER:user, SMTP_PASS:pass, EMAIL_FROM:from } = process.env;
  if (!host || !port || !user || !pass || !from) throw new HttpError(503, "Email is not set up, so this is unavailable right now");
  return { host, port:Number(port), user, pass, from };
}
// The emails leave out the person's name: anyone can type any name at sign-up, so it could carry a stranger's message.
async function send(to: string, subject: string, intro: string, button: string, url: string, note: string) {
  const { host, port, user, pass, from } = mailSettings();
  const secure = port === 465;
  const transport = nodemailer.createTransport({ host, port, secure, requireTLS:!secure, auth:{ user, pass }, connectionTimeout:10000, greetingTimeout:10000, socketTimeout:10000 });
  await transport.sendMail({
    from, to, subject,
    text:`${intro}\n\n${url}\n\n${note}`,
    html:`<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1a1c1c;max-width:480px"><h1 style="font-size:20px">QuickDine</h1><p>${intro}</p><p><a href="${url}" style="display:inline-block;background:#1a1c1c;color:#ffffff;padding:12px 24px;text-decoration:none">${button}</a></p><p>Or open this link:<br><a href="${url}">${url}</a></p><p style="color:#555555">${note}</p></div>`,
  });
}
const link = (path: string, token: string) => `${allowedOrigins()[0]}/${path}?token=${token}`;
export const sendConfirmation = (to: string, token: string) =>
  send(to, "Confirm your QuickDine account", "Confirm your email to finish creating your QuickDine account.", "Confirm my email", link("confirm-email", token), "This link works once, for 24 hours. If you didn't sign up, ignore this email and no account will be created.");
export const sendPasswordReset = (to: string, token: string) =>
  send(to, "Reset your QuickDine password", "Use this link to choose a new QuickDine password.", "Choose a new password", link("reset-password", token), "This link works once, for 1 hour. If you didn't ask for it, ignore this email and your password stays the same.");
