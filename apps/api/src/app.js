import cors from "cors";
import express from "express";
import fs from "node:fs";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorMiddleware.js";
import { router } from "./routes/index.js";
import { AppError } from "./utils/appError.js";

export function createApp() {
  const app = express();
  const uploadDir = env.uploadDir;
  const allowedOrigins = new Set(env.clientUrls);
  const localDevelopmentOriginPattern = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/;

  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  app.use(
    cors({
      origin(origin, callback) {
        if (
          !origin ||
          allowedOrigins.has(origin) ||
          (env.nodeEnv === "development" && localDevelopmentOriginPattern.test(origin))
        ) {
          callback(null, true);
          return;
        }

        callback(new AppError("Origin not allowed by CORS.", 403));
      },
      credentials: true,
    }),
  );
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(express.json({ limit: env.jsonBodyLimit }));
  app.use(express.urlencoded({ extended: true, limit: env.jsonBodyLimit }));

  app.get("/", (_req, res) => {
    res.json({
      name: "PixRoom+ API",
      version: "v1",
    });
  });

  app.use("/api", router);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
