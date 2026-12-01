import { Document, model, Schema, Types } from "mongoose";

export interface IReview extends Document {
    restaurant: Types.ObjectId;
    user: Types.ObjectId;
    booking: Types.ObjectId;
    rating: number;
    comment?: string;
    createdAt: Date;
    updatedAt: Date;
}
const ReviewSchema = new Schema<IReview>(
    {
        restaurant: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true },
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        // One review per completed visit.
        booking: { type: Schema.Types.ObjectId, ref: "Booking", required: true, unique: true },
        rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
        comment: { type: String, trim: true, maxlength: 1000 },
    },
    { timestamps: true }
);
ReviewSchema.index({ restaurant: 1, createdAt: -1 });

export const Review = model<IReview>("Review", ReviewSchema);
