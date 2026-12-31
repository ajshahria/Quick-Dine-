import { Router } from "express";
import { createOwnerRestaurant, getOwnerAnalytics, getOwnerBookings, getFloor, getOwnerRestaurant, streamEvents, updateBookingStatus, updateOwnerRestaurant, updateTables } from "../controllers/ownerController.js";
import upload from "../config/multer.js";
import { ownerOnly, protect } from "../middlewares/auth.js";


const ownerRouter = Router();

ownerRouter.use(protect)
ownerRouter.use(ownerOnly)

ownerRouter.get("/restaurant",getOwnerRestaurant)
ownerRouter.post("/restaurant",upload.single("image"),createOwnerRestaurant)
ownerRouter.put("/restaurant",upload.single("image"),updateOwnerRestaurant)
ownerRouter.get("/bookings",getOwnerBookings)
ownerRouter.get("/analytics",getOwnerAnalytics)
ownerRouter.put("/tables",updateTables)
ownerRouter.get("/floor",getFloor)
ownerRouter.get("/events",streamEvents)
ownerRouter.put("/bookings/:id/status",updateBookingStatus)

export default ownerRouter;
