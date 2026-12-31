import { Router } from "express";
import { protect } from "../middlewares/auth.js";
import { createEntry, deleteEntry, getMyEntries } from "../controllers/waitlistController.js";

const waitlistRouter = Router();
waitlistRouter.use(protect);
waitlistRouter.post("/", createEntry);
waitlistRouter.get("/my", getMyEntries);
waitlistRouter.delete("/:id", deleteEntry);

export default waitlistRouter;
