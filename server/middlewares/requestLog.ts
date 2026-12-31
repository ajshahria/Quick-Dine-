import type { RequestHandler } from "express";
import { randomUUID } from "node:crypto";
// One JSON line per request. The query string is left out because it can hold search text.
export const requestLog: RequestHandler = (req, res, next) => {
  const id = randomUUID();
  const started = performance.now();
  const path = req.path;
  res.locals.requestId = id;
  res.set("X-Request-Id", id);
  res.on("finish", () => {
    if (process.env.NODE_ENV === "test") return;
    console.log(JSON.stringify({ level:res.statusCode >= 500 ? "error" : "info", requestId:id, method:req.method, path, status:res.statusCode, ms:Math.round(performance.now() - started) }));
  });
  next();
};
