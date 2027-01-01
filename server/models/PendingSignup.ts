import { Schema, model } from "mongoose";
// A sign-up waiting for its email link. It becomes a User only when the link is used.
const schema = new Schema({
  name: { type:String, required:true },
  email: { type:String, required:true, index:true },
  phone: { type:String },
  role: { type:String, enum:["user", "owner"], required:true },
  password: { type:String, required:true },
  tokenHash: { type:String, required:true, unique:true },
  expiresAt: { type:Date, required:true, index:{ expires:0 } },
}, { timestamps:true });
export const PendingSignup = model("PendingSignup", schema);
