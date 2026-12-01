import { Router } from "express";
import { getFeaturedRestaurants, getRestaurantAvailability, getRestaurants, getRestaurantsBySlug } from "../controllers/restaurantController.js";
import { createReview, getReviews } from "../controllers/reviewController.js";
import { protect } from "../middlewares/auth.js";


const restaurantRouter = Router();

restaurantRouter.get('/',getRestaurants);
restaurantRouter.get('/featured',getFeaturedRestaurants);
restaurantRouter.get('/:slug',getRestaurantsBySlug);
restaurantRouter.get('/:id/availability',getRestaurantAvailability);
restaurantRouter.get('/:id/reviews',getReviews);
restaurantRouter.post('/:id/reviews',protect,createReview);


export default restaurantRouter;
