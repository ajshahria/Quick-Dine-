import { Router } from "express";
import { getMe, loginUser, registerUser, logoutUser, getDemo, startDemo, confirmEmail, forgotPassword, resetPassword } from "../controllers/authController.js";
import { csrfToken } from "../middlewares/csrf.js";
import { rateLimit } from "express-rate-limit";
import { protect } from "../middlewares/auth.js";


const authRouter = Router()
const loginLimiter = rateLimit({ windowMs:15 * 60 * 1000, limit:30, standardHeaders:"draft-8", legacyHeaders:false, message:{message:"Too many sign-in attempts; try again later"} });
const demoLimiter = rateLimit({ windowMs:15 * 60 * 1000, limit:60, standardHeaders:"draft-8", legacyHeaders:false, message:{message:"The demo is busy; try again in a few minutes"} });
const emailLimiter = rateLimit({ windowMs:15 * 60 * 1000, limit:30, standardHeaders:"draft-8", legacyHeaders:false, message:{message:"Too many attempts; try again later"} });
authRouter.get("/csrf", csrfToken);
authRouter.post("/logout", logoutUser);

authRouter.post("/register",loginLimiter,registerUser)
authRouter.post("/login",loginLimiter,loginUser)
authRouter.post("/confirm-email",emailLimiter,confirmEmail)
authRouter.post("/forgot-password",emailLimiter,forgotPassword)
authRouter.post("/reset-password",emailLimiter,resetPassword)
authRouter.get("/demo",getDemo)
authRouter.post("/demo",demoLimiter,startDemo)
authRouter.get("/me",protect,getMe)

export default authRouter;
