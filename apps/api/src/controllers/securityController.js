import bcrypt from "bcryptjs";
import crypto from "crypto";
import { User } from "../models/User.js";
import { AppError } from "../utils/appError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function getAuthToken(req) {
  const authHeader = req.headers.authorization || "";
  return authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
}

function generateBase32Secret(length = 32) {
  const bytes = crypto.randomBytes(length);
  let secret = "";

  for (const byte of bytes) {
    secret += base32Alphabet[byte % base32Alphabet.length];
  }

  return secret;
}

function base32ToBuffer(secret = "") {
  const cleanSecret = secret.replace(/=+$/g, "").toUpperCase();
  let bits = "";

  for (const char of cleanSecret) {
    const value = base32Alphabet.indexOf(char);

    if (value < 0) {
      continue;
    }

    bits += value.toString(2).padStart(5, "0");
  }

  const bytes = [];

  for (let index = 0; index + 8 <= bits.length; index += 8) {
    bytes.push(parseInt(bits.slice(index, index + 8), 2));
  }

  return Buffer.from(bytes);
}

function generateTotp(secret, stepOffset = 0) {
  const counter = Math.floor(Date.now() / 30000) + stepOffset;
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(BigInt(counter));

  const hmac = crypto.createHmac("sha1", base32ToBuffer(secret)).update(counterBuffer).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const binary = ((hmac[offset] & 0x7f) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3];

  return String(binary % 1000000).padStart(6, "0");
}

export function verifyTotp(secret, code) {
  const normalizedCode = String(code || "").trim();

  return [-1, 0, 1].some((offset) => generateTotp(secret, offset) === normalizedCode);
}

async function findUserWithSecurity(userId) {
  const user = await User.findById(userId).select("+twoFactor.secret");

  if (!user) {
    throw new AppError("User not found.", 404);
  }

  return user;
}

async function verifyPassword(user, password) {
  const matches = await bcrypt.compare(String(password || ""), user.passwordHash);

  if (!matches) {
    throw new AppError("Invalid current password.", 401);
  }
}

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;

  if (!currentPassword || !newPassword || !confirmPassword) {
    throw new AppError("Current password, new password, and confirmation are required.");
  }

  if (!/^(?=.*[A-Za-z])(?=.*\d).{8,128}$/.test(newPassword)) {
    throw new AppError("New password must be 8-128 characters and include a letter and a number.");
  }

  if (newPassword !== confirmPassword) {
    throw new AppError("New password and confirmation do not match.");
  }

  const user = await findUserWithSecurity(req.user._id);
  await verifyPassword(user, currentPassword);
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();

  res.json({ message: "Password updated successfully." });
});

export const setupTwoFactor = asyncHandler(async (req, res) => {
  const { currentPassword } = req.body;
  const user = await findUserWithSecurity(req.user._id);

  await verifyPassword(user, currentPassword);

  const secret = generateBase32Secret();
  user.twoFactor = { enabled: false, secret };
  await user.save();

  const otpauthUrl = `otpauth://totp/PixRoom%2B:${encodeURIComponent(user.email)}?secret=${secret}&issuer=PixRoom%2B`;

  res.json({
    message: "Two-factor setup started.",
    setupKey: secret,
    otpauthUrl,
  });
});

export const verifyTwoFactor = asyncHandler(async (req, res) => {
  const { otpCode } = req.body;
  const user = await findUserWithSecurity(req.user._id);

  if (!user.twoFactor?.secret) {
    throw new AppError("Start two-factor setup first.");
  }

  if (!verifyTotp(user.twoFactor.secret, otpCode)) {
    throw new AppError("Invalid authentication code.", 401);
  }

  user.twoFactor.enabled = true;
  await user.save();

  res.json({ message: "Two-factor authentication enabled.", twoFactorEnabled: true });
});

export const disableTwoFactor = asyncHandler(async (req, res) => {
  const { currentPassword, otpCode } = req.body;
  const user = await findUserWithSecurity(req.user._id);

  await verifyPassword(user, currentPassword);

  if (user.twoFactor?.enabled && !verifyTotp(user.twoFactor.secret, otpCode)) {
    throw new AppError("Invalid authentication code.", 401);
  }

  user.twoFactor = { enabled: false, secret: "" };
  await user.save();

  res.json({ message: "Two-factor authentication disabled.", twoFactorEnabled: false });
});

export const listSessions = asyncHandler(async (req, res) => {
  const token = getAuthToken(req);
  const sessionId = token ? crypto.createHash("sha256").update(token).digest("hex").slice(0, 16) : "current";

  res.json({
    sessions: [
      {
        id: sessionId,
        device: req.headers["user-agent"] || "Current browser",
        browser: req.headers["user-agent"] || "Current browser",
        location: "Location unavailable",
        lastActiveAt: new Date().toISOString(),
        current: true,
      },
    ],
  });
});

export const revokeSession = asyncHandler(async (req, res) => {
  const { sessionId } = req.params;
  const token = getAuthToken(req);
  const currentSessionId = token ? crypto.createHash("sha256").update(token).digest("hex").slice(0, 16) : "current";

  if (sessionId === currentSessionId) {
    throw new AppError("This is your current session. Please confirm explicitly from the secure settings page before signing out here.", 400);
  }

  res.json({ message: "Session revocation requested.", revokedSessionId: sessionId });
});
