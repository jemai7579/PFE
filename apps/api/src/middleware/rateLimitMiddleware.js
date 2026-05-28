import { rateLimit } from "express-rate-limit";
import { AppError } from "../utils/appError.js";

function createLimiter(windowMs, limit, message) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message },
  });
}

const failedLoginAttempts = new Map();
const failedLoginWindowMs = 5 * 60 * 1000;
const maxFailedLogins = 5;
const failedLoginMessage = "Too many incorrect login attempts. Please wait a few minutes and try again.";

function getLoginKeys(email, req) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const remoteAddress = req.ip || req.socket?.remoteAddress || "unknown";
  return [`email:${normalizedEmail}`, `ip:${remoteAddress}`];
}

function getActiveAttemptRecord(key) {
  const record = failedLoginAttempts.get(key);

  if (!record || record.expiresAt <= Date.now()) {
    failedLoginAttempts.delete(key);
    return null;
  }

  return record;
}

export function recordFailedPasswordAttempt(email, req) {
  const keys = getLoginKeys(email, req);
  let isLocked = false;

  keys.forEach((key) => {
    const current = getActiveAttemptRecord(key) || {
      attempts: 0,
      expiresAt: Date.now() + failedLoginWindowMs,
    };
    const next = {
      attempts: current.attempts + 1,
      expiresAt: current.expiresAt,
    };

    failedLoginAttempts.set(key, next);
    isLocked = isLocked || next.attempts >= maxFailedLogins;
  });

  if (isLocked) {
    throw new AppError(failedLoginMessage, 429);
  }
}

export function isPasswordLoginTemporarilyLocked(email, req) {
  return getLoginKeys(email, req).some((key) => (getActiveAttemptRecord(key)?.attempts || 0) >= maxFailedLogins);
}

export function clearFailedPasswordAttempts(email, req) {
  getLoginKeys(email, req).forEach((key) => failedLoginAttempts.delete(key));
}

export function throwFailedLoginLockError() {
  throw new AppError(failedLoginMessage, 429);
}

export const assistantLimiter = createLimiter(
  60 * 1000,
  30,
  "Please wait a moment before sending another assistant message. You can continue using the platform normally.",
);
