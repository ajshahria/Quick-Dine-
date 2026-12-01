/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import toast from "react-hot-toast";
import api from "../../lib/api.ts";

interface ReviewFormProps {
    booking: { _id: string; restaurant?: { _id: string; name?: string } };
    onReviewed: (bookingId: string) => void;
    onCancel: () => void;
}

export default function ReviewForm({ booking, onReviewed, onCancel }: ReviewFormProps) {
    const [rating, setRating] = useState("5");
    const [comment, setComment] = useState("");
    const [saving, setSaving] = useState(false);
    const ratingId = `review-rating-${booking._id}`;
    const commentId = `review-comment-${booking._id}`;

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving || !booking.restaurant?._id) return;
        setSaving(true);
        try {
            await api.post(`/restaurants/${booking.restaurant._id}/reviews`, {
                bookingId: booking._id,
                rating: Number(rating),
                comment: comment.trim() || undefined,
            });
            toast.success("Thank you, your review has been published.");
            onReviewed(booking._id);
        } catch (error: any) {
            toast.error(error?.response?.data?.message || "Review could not be saved.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={submit} aria-label={`Review ${booking.restaurant?.name || "visit"}`} className="space-y-2 min-w-56">
            <label htmlFor={ratingId} className="block text-xs text-black/55">Rating</label>
            <select id={ratingId} value={rating} onChange={(e) => setRating(e.target.value)} className="border px-2 py-1 text-sm w-full">
                {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} / 5</option>
                ))}
            </select>
            <label htmlFor={commentId} className="block text-xs text-black/55">Comment (optional)</label>
            <textarea id={commentId} value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} className="border px-2 py-1 text-sm w-full" rows={3} />
            <div className="flex gap-2">
                <button type="submit" disabled={saving} className="border px-3 py-1 text-xs rounded-sm bg-primary text-on-primary disabled:opacity-50">
                    {saving ? "Publishing…" : "Publish review"}
                </button>
                <button type="button" disabled={saving} onClick={onCancel} className="border px-3 py-1 text-xs rounded-sm disabled:opacity-50">Cancel</button>
            </div>
        </form>
    );
}
