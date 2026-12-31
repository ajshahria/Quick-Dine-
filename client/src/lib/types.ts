export interface Table { label:string; seats:number; x:number; y:number; group?:string }
export interface FloorBooking { _id:string; name:string; time:string; guests:number; tables:string[] }
export interface FloorTable extends Table { booking:FloorBooking | null }
export interface Slot { time:string; availableSeats:number; isAvailable:boolean }
export interface WaitlistEntry {
  _id:string; date:string; time:string; guests:number; status:"waiting" | "offered"; expiresAt?:string;
  restaurant:{ name:string; slug:string; location:string; image:string } | null;
}
export const errorMessage = (error: unknown, fallback: string) =>
  (error as { response?:{ data?:{ message?:string } } })?.response?.data?.message || fallback;
