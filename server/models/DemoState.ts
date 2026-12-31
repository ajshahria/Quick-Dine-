import { model, Schema } from "mongoose";
// A single record that decides which request resets the shared demo data.
export const DemoState = model("DemoState", new Schema({ _id:{ type:String, required:true }, resetAt:{ type:Date, required:true } }));
