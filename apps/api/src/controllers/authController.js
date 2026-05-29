import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import { AccountTypeRequest } from "../models/AccountTypeRequest.js";
import { PlatformSettings } from "../models/PlatformSettings.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/appError.js";
import { signToken } from "../utils/auth.js";
import { accountTypes, getPlanFeatures, resolveAccountType } from "../services/subscriptionService.js";
import {
  clearFailedPasswordAttempts,
  isPasswordLoginTemporarilyLocked,
  recordFailedPasswordAttempt,
  throwFailedLoginLockError,
} from "../middleware/rateLimitMiddleware.js";
import { verifyTotp } from "./securityController.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordPattern = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;

function sanitizeUser(user) {
  const photographerProfile = user.photographerProfile || {};
  const accountType = user.accountType || (user.subscriptionPlan === "free" ? "standard" : user.subscriptionPlan);

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    accountType,
    subscriptionPlan: user.subscriptionPlan,
    subscriptionStatus: user.subscriptionStatus,
    trialEndsAt: user.trialEndsAt,
    photographerProfile: {
      ...photographerProfile,
      displayName: photographerProfile.displayName || user.name,
      location: photographerProfile.location || photographerProfile.city || "",
      city: photographerProfile.city || photographerProfile.location || "",
      servicePackages: photographerProfile.servicePackages || [],
      availabilityLabel: photographerProfile.availabilityLabel || "Available for new bookings",
      bookingPreferences: photographerProfile.bookingPreferences || "",
      communicationPreferences: photographerProfile.communicationPreferences || "",
    },
    twoFactor: {
      enabled: Boolean(user.twoFactor?.enabled),
    },
    features: getPlanFeatures(user),
  };
}

export const register = asyncHandler(async (req, res) => {
  const settings = await PlatformSettings.findOne();
  if (settings && !settings.registrationEnabled) {
    throw new AppError("Registration is temporarily disabled. Please try again later.", 403);
  }

  const {
    name,
    email,
    password,
    accountType: requestedAccountType = req.body.plan || "standard",
    city = "",
    specialty = "",
    bio = "",
    phone = "",
    servicePackages = "",
  } = req.body;

  if (!name || !email || !password) {
    throw new AppError("Name, email, and password are required.");
  }

  if (!emailPattern.test(String(email).trim())) {
    throw new AppError("Enter a valid email address.");
  }

  if (String(name).trim().length < 2 || String(name).trim().length > 80) {
    throw new AppError("Name must be between 2 and 80 characters.");
  }

  if (!passwordPattern.test(password)) {
    throw new AppError("Password must be 8-128 characters and include a letter and a number.");
  }

  if (!accountTypes.includes(String(requestedAccountType).toLowerCase())) {
    throw new AppError("Choose a valid account type.");
  }

  const normalizedEmail = email.toLowerCase().trim();
  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    throw new AppError("An account with this email already exists.", 409);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const requestedType = String(requestedAccountType).toLowerCase();
  const account = resolveAccountType("standard");
  const photographerProfile =
    requestedType === "photographer"
      ? {
          city: String(city).trim(),
          location: String(city).trim(),
          bio: String(bio).trim(),
          phone: String(phone).trim(),
          specialties: String(specialty)
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          servicePackages: String(servicePackages)
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
        }
      : undefined;

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: "user",
    accountType: account.accountType,
    subscriptionPlan: account.subscriptionPlan,
    subscriptionStatus: account.subscriptionStatus,
    trialEndsAt: account.trialEndsAt,
    photographerProfile,
  });

  if (["premium", "photographer"].includes(requestedType)) {
    await AccountTypeRequest.create({
      user: user._id,
      currentType: "standard",
      requestedType,
      reason: "Requested during registration.",
    });
  }

  const token = signToken(user._id.toString());

  res.status(201).json({
    message:
      requestedType === "standard"
        ? "Account created successfully."
        : "Account created. Your access request is pending admin approval.",
    token,
    user: sanitizeUser(user),
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password, otpCode } = req.body;

  if (!email || !password) {
    throw new AppError("Email and password are required.");
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select("+twoFactor.secret");

  if (!user || user.isDeleted) {
    throw new AppError("Invalid email or password.", 401);
  }

  if (user.isBlocked) {
    throw new AppError("Your account has been blocked. Please contact support.", 403);
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);

  if (!passwordMatches) {
    if (isPasswordLoginTemporarilyLocked(email, req)) {
      throwFailedLoginLockError();
    }

    recordFailedPasswordAttempt(email, req);
    throw new AppError("Invalid email or password.", 401);
  }

  clearFailedPasswordAttempts(email, req);

  if (user.twoFactor?.enabled) {
    if (!otpCode) {
      res.json({
        requiresTwoFactor: true,
        message: "Enter the authentication code from your authenticator app to finish signing in.",
      });
      return;
    }

    if (!verifyTotp(user.twoFactor.secret, otpCode)) {
      throw new AppError("That authenticator code is not correct. Please try again.", 401);
    }
  }

  const token = signToken(user._id.toString());
  user.lastLoginAt = new Date();
  await user.save();

  res.json({
    message: "Logged in successfully.",
    token,
    user: sanitizeUser(user),
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);

  res.json({
    user: sanitizeUser(user),
  });
});
