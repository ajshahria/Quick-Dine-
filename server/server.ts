import "dotenv/config";
import { createApp } from "./app.js";
import { expireOffers } from "./services/reservations.js";
import connectDB from "./config/db.js";
const app = createApp();
if (!process.env.VERCEL) {
  const port = process.env.PORT || 5000;
  app.listen(port, error => {
    // Express 5 also calls this when the port cannot be opened.
    if (error) throw error;
    console.log(`QuickDine API listening on ${port}`);
  });
  setInterval(() => {
    connectDB().then(expireOffers).catch(error => console.error(JSON.stringify({ level:"error", job:"expireOffers", error:String(error) })));
  }, 60000).unref();
}
export default app;
