import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const apiRootEnvPath = path.resolve(currentDir, "../../.env");

dotenv.config({ path: apiRootEnvPath });

const defaultClientUrls = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://[::1]:5173",
];

function parseClientUrls(value) {
  const configuredUrls = (value || "")
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean);

  return [...new Set([...configuredUrls, ...defaultClientUrls])];
}

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 4000),
  mongoUri: process.env.MONGO_URI || process.env.DATABASE_URL || "mongodb://127.0.0.1:27017/pixroom-plus",
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
  clientUrls: parseClientUrls(process.env.CLIENT_URL),
  jwtSecret: process.env.JWT_SECRET || (process.env.NODE_ENV === "production" ? "" : "development-only-change-me"),
  openAiApiKey: process.env.OPENAI_API_KEY || "",
  aiModel: process.env.AI_MODEL || "gpt-4o-mini",
  uploadDir: path.resolve(currentDir, "../../", process.env.UPLOAD_DIR || "uploads"),
  jsonBodyLimit: process.env.JSON_BODY_LIMIT || "1mb",
};

if (env.nodeEnv === "production" && !env.jwtSecret) {
  throw new Error("JWT_SECRET is required in production.");
}
