import { Router } from "express";
import { protect } from "../middlewares/auth.js";
import { cancelBooking, createBooking, getMyBookings, reschedule } from "../controllers/bookingController.js";



const bookingRouter =Router();

bookingRouter.post("/", protect , createBooking)
bookingRouter.get("/my", protect , getMyBookings)
bookingRouter.put("/:id/cancel", protect , cancelBooking)
bookingRouter.put("/:id/reschedule", protect , reschedule)


export default bookingRouter;