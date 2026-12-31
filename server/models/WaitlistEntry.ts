import { Document, model, Schema, Types } from "mongoose";

export interface IWaitlistEntry extends Document {
    user: Types.ObjectId;
    restaurant: Types.ObjectId;
    date: Date;
    time: string;
    guests: number;
    status: "waiting" | "offered" | "booked" | "expired";
    // An offer holds real seats until expiresAt.
    tables: string[];
    durationMinutes?: number;
    expiresAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}
const schema = new Schema<IWaitlistEntry>(
    {
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        restaurant: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true },
        date: { type: Date, required: true },
        time: { type: String, required: true },
        guests: { type: Number, required: true, min: 1, validate: Number.isInteger },
        status: { type: String, enum: ["waiting", "offered", "booked", "expired"], default: "waiting" },
        tables: [{ type: String }],
        durationMinutes: { type: Number },
        expiresAt: { type: Date },
    },
    { timestamps: true }
);
schema.index({ restaurant: 1, date: 1, status: 1, createdAt: 1 });
schema.index({ user: 1, status: 1 });
schema.index({ status: 1, expiresAt: 1 });

export const WaitlistEntry = model<IWaitlistEntry>("WaitlistEntry", schema);
