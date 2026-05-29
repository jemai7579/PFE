import fs from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { AccountTypeRequest } from "../models/AccountTypeRequest.js";
import { AdminAuditLog } from "../models/AdminAuditLog.js";
import { AiUsageLog } from "../models/AiUsageLog.js";
import { BookingRequest } from "../models/BookingRequest.js";
import { PlatformSettings } from "../models/PlatformSettings.js";
import { Room } from "../models/Room.js";
import { RoomInvitation } from "../models/RoomInvitation.js";
import { SupportRequest } from "../models/SupportRequest.js";
import { User } from "../models/User.js";
import { getPlanFeatures, resolveAccountType } from "../services/subscriptionService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/appError.js";
import { signToken } from "../utils/auth.js";
import {
  clearFailedPasswordAttempts,
  isPasswordLoginTemporarilyLocked,
  recordFailedPasswordAttempt,
  throwFailedLoginLockError,
} from "../middleware/rateLimitMiddleware.js";
import { verifyTotp } from "./securityController.js";

const userRoles = ["user", "admin", "photographer"];
const accountTypes = ["standard", "premium", "photographer"];
const subscriptionStatuses = ["inactive", "active", "trial"];
const bookingStatuses = ["pending", "accepted", "rejected", "completed"];
const supportStatuses = ["open", "in_progress", "resolved", "closed"];
const supportPriorities = ["low", "medium", "high"];

function assertObjectId(value, label = "ID") {
  if (!mongoose.Types.ObjectId.isValid(value)) {
    throw new AppError(`${label} is not valid.`, 400);
  }
}

function getPagination(query) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.min(Math.max(Number(query.limit || 20), 1), 100);
  return { page, limit, skip: (page - 1) * limit };
}

function serializeUser(user) {
  const features = getPlanFeatures(user);
  const profile = user.photographerProfile || {};

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    accountType: features.accountType,
    subscriptionPlan: user.subscriptionPlan,
    subscriptionStatus: user.subscriptionStatus,
    trialEndsAt: user.trialEndsAt,
    isBlocked: Boolean(user.isBlocked),
    blockedReason: user.blockedReason || "",
    blockedAt: user.blockedAt,
    isDeleted: Boolean(user.isDeleted),
    deletedAt: user.deletedAt,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    photographerProfile: {
      displayName: profile.displayName || user.name,
      city: profile.city || profile.location || "",
      location: profile.location || profile.city || "",
      phone: profile.phone || "",
      bio: profile.bio || "",
      specialties: profile.specialties || [],
      priceRange: profile.priceRange || "",
      portfolioImages: profile.portfolioImages || [],
      rating: profile.rating || 0,
      reviewCount: profile.reviewCount || 0,
      servicePackages: profile.servicePackages || [],
      isAvailable: profile.isAvailable ?? true,
      availabilityLabel: profile.availabilityLabel || "",
      bookingPreferences: profile.bookingPreferences || "",
      communicationPreferences: profile.communicationPreferences || "",
      profilePhoto: profile.profilePhoto || "",
    },
  };
}

function serializeRoom(room) {
  return {
    id: room._id,
    title: room.title,
    description: room.description,
    eventDate: room.eventDate,
    visibility: room.visibility,
    code: room.code,
    owner: room.owner
      ? {
          id: room.owner._id,
          name: room.owner.name,
          email: room.owner.email,
        }
      : null,
    admins: room.admins || [],
    members: room.members || [],
    uploadsCount: room.uploads?.length || 0,
    commentsCount: room.comments?.length || 0,
    uploads: room.uploads || [],
    comments: room.comments || [],
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
}

function serializeBooking(request) {
  return {
    id: request._id,
    status: request.status,
    eventType: request.eventType,
    eventDate: request.eventDate,
    location: request.location,
    message: request.message,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
    client: request.client ? { id: request.client._id, name: request.client.name, email: request.client.email } : null,
    photographer: request.photographer
      ? { id: request.photographer._id, name: request.photographer.photographerProfile?.displayName || request.photographer.name, email: request.photographer.email }
      : null,
  };
}

function serializeSupport(request) {
  return {
    id: request._id,
    category: request.category,
    subject: request.subject,
    message: request.message,
    pageContext: request.pageContext,
    status: request.status,
    priority: request.priority,
    adminNote: request.adminNote,
    resolvedAt: request.resolvedAt,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
    user: request.user ? { id: request.user._id, name: request.user.name, email: request.user.email } : null,
    resolvedBy: request.resolvedBy ? { id: request.resolvedBy._id, name: request.resolvedBy.name } : null,
  };
}

function serializeAccountTypeRequest(request) {
  return {
    id: request._id,
    requestedType: request.requestedType,
    currentType: request.currentType,
    status: request.status,
    reason: request.reason || "",
    adminNote: request.adminNote || "",
    reviewedAt: request.reviewedAt,
    createdAt: request.createdAt,
    user: request.user ? { id: request.user._id, name: request.user.name, email: request.user.email, accountType: request.user.accountType } : null,
    reviewedBy: request.reviewedBy ? { id: request.reviewedBy._id, name: request.reviewedBy.name } : null,
  };
}

async function logAdminAction(admin, action, targetType, targetId, metadata = {}) {
  await AdminAuditLog.create({
    admin: admin._id,
    action,
    targetType,
    targetId: String(targetId),
    metadata,
  });
}

async function ensureTargetUser(userId) {
  assertObjectId(userId, "User ID");
  const user = await User.findById(userId).select("+twoFactor.secret");

  if (!user) {
    throw new AppError("User not found.", 404);
  }

  return user;
}

async function ensureCanDemoteOrDeleteAdmin(targetUser, currentAdmin) {
  if (targetUser._id.toString() === currentAdmin._id.toString()) {
    throw new AppError("Administrators cannot block, delete, or remove their own admin access.", 403);
  }

  if (targetUser.role === "admin") {
    const adminCount = await User.countDocuments({ role: "admin", isDeleted: { $ne: true } });
    if (adminCount <= 1) {
      throw new AppError("The last admin account cannot be removed.", 403);
    }
  }
}

async function getSettingsDocument() {
  let settings = await PlatformSettings.findOne();

  if (!settings) {
    settings = await PlatformSettings.create({});
  }

  return settings;
}

export const loginAdmin = asyncHandler(async (req, res) => {
  const { email, password, otpCode } = req.body;

  if (!email || !password) {
    throw new AppError("Admin email and password are required.");
  }

  const normalizedEmail = String(email).toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select("+twoFactor.secret");

  if (!user || user.isDeleted) {
    throw new AppError("Invalid admin credentials.", 401);
  }

  if (user.isBlocked) {
    throw new AppError("This admin account is blocked.", 403);
  }

  if (user.role !== "admin") {
    throw new AppError("Administrator access is required.", 403);
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);

  if (!passwordMatches) {
    if (isPasswordLoginTemporarilyLocked(normalizedEmail, req)) {
      throwFailedLoginLockError();
    }

    recordFailedPasswordAttempt(normalizedEmail, req);
    throw new AppError("Invalid admin credentials.", 401);
  }

  clearFailedPasswordAttempts(normalizedEmail, req);

  if (user.twoFactor?.enabled) {
    if (!otpCode) {
      res.json({
        requiresTwoFactor: true,
        message: "Enter the authentication code from your authenticator app to finish admin sign-in.",
      });
      return;
    }

    if (!verifyTotp(user.twoFactor.secret, otpCode)) {
      throw new AppError("That authenticator code is not correct. Please try again.", 401);
    }
  }

  user.lastLoginAt = new Date();
  await user.save();

  res.json({
    message: "Admin logged in successfully.",
    token: signToken(user._id.toString()),
    user: serializeUser(user),
  });
});

export const getAdminMe = asyncHandler(async (req, res) => {
  res.json({ user: serializeUser(req.user) });
});

export const getAdminOverview = asyncHandler(async (_req, res) => {
  const [
    totalUsers,
    blockedUsers,
    deletedUsers,
    totalPhotographers,
    premiumUsers,
    photographerPlanUsers,
    totalRooms,
    publicRooms,
    privateRooms,
    bookingCounts,
    pendingSubscriptionRequests,
    pendingSupportTickets,
    aiUsageCount,
    rooms,
    latestUsers,
    latestRooms,
    latestBookings,
    latestSupport,
    latestSubscriptions,
    latestAuditLogs,
  ] = await Promise.all([
    User.countDocuments({ isDeleted: { $ne: true } }),
    User.countDocuments({ isBlocked: true, isDeleted: { $ne: true } }),
    User.countDocuments({ isDeleted: true }),
    User.countDocuments({ accountType: "photographer", isDeleted: { $ne: true } }),
    User.countDocuments({ accountType: "premium", isDeleted: { $ne: true } }),
    User.countDocuments({ accountType: "photographer", isDeleted: { $ne: true } }),
    Room.countDocuments(),
    Room.countDocuments({ visibility: "public" }),
    Room.countDocuments({ visibility: "private" }),
    BookingRequest.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    AccountTypeRequest.countDocuments({ status: "pending" }),
    SupportRequest.countDocuments({ status: { $in: ["open", "in_progress"] } }),
    AiUsageLog.countDocuments(),
    Room.find().select("uploads comments"),
    User.find({ isDeleted: { $ne: true } }).sort({ createdAt: -1 }).limit(5),
    Room.find().populate("owner", "name email").sort({ createdAt: -1 }).limit(5),
    BookingRequest.find().populate("client", "name email").populate("photographer", "name email photographerProfile").sort({ createdAt: -1 }).limit(5),
    SupportRequest.find().populate("user", "name email").sort({ createdAt: -1 }).limit(5),
    AccountTypeRequest.find({ status: "pending" }).populate("user", "name email accountType").sort({ createdAt: -1 }).limit(5),
    AdminAuditLog.find().populate("admin", "name email").sort({ createdAt: -1 }).limit(8),
  ]);

  const bookingMap = Object.fromEntries(bookingCounts.map((item) => [item._id, item.count]));

  res.json({
    stats: {
      totalUsers,
      activeUsers: totalUsers - blockedUsers,
      blockedUsers,
      deletedUsers,
      totalPhotographers,
      totalRooms,
      publicRooms,
      privateRooms,
      totalUploadedPhotos: rooms.reduce((sum, room) => sum + room.uploads.length, 0),
      totalComments: rooms.reduce((sum, room) => sum + room.comments.length, 0),
      totalBookingRequests: Object.values(bookingMap).reduce((sum, count) => sum + count, 0),
      pendingBookingRequests: bookingMap.pending || 0,
      acceptedBookingRequests: bookingMap.accepted || 0,
      rejectedBookingRequests: bookingMap.rejected || 0,
      subscriptionRequestsPending: pendingSubscriptionRequests,
      premiumUsers,
      photographerPlanUsers,
      supportTicketsPending: pendingSupportTickets,
      aiUsageMessages: aiUsageCount,
    },
    recent: {
      users: latestUsers.map(serializeUser),
      rooms: latestRooms.map(serializeRoom),
      bookingRequests: latestBookings.map(serializeBooking),
      supportRequests: latestSupport.map(serializeSupport),
      subscriptionRequests: latestSubscriptions.map(serializeAccountTypeRequest),
      auditLogs: latestAuditLogs.map((log) => ({
        id: log._id,
        action: log.action,
        targetType: log.targetType,
        targetId: log.targetId,
        metadata: log.metadata,
        createdAt: log.createdAt,
        admin: log.admin ? { id: log.admin._id, name: log.admin.name, email: log.admin.email } : null,
      })),
    },
  });
});

export const listAdminUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { search, role, plan, status } = req.query;
  const query = {};

  if (search?.trim()) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    query.$or = [{ name: regex }, { email: regex }];
  }

  if (role && userRoles.includes(role)) {
    query.role = role;
  }

  if (plan && accountTypes.includes(plan)) {
    query.accountType = plan;
  }

  if (status === "blocked") {
    query.isBlocked = true;
    query.isDeleted = { $ne: true };
  } else if (status === "deleted") {
    query.isDeleted = true;
  } else {
    query.isDeleted = { $ne: true };
    if (status === "active") {
      query.isBlocked = { $ne: true };
    }
  }

  const [users, total] = await Promise.all([
    User.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(query),
  ]);

  res.json({ users: users.map(serializeUser), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const getAdminUser = asyncHandler(async (req, res) => {
  const user = await ensureTargetUser(req.params.userId);
  const [roomsCount, uploadsCount, commentsCount, bookingsCount, supportCount] = await Promise.all([
    Room.countDocuments({ $or: [{ owner: user._id }, { members: user._id }, { admins: user._id }] }),
    Room.countDocuments({ "uploads.uploadedBy": user._id }),
    Room.countDocuments({ "comments.author": user._id }),
    BookingRequest.countDocuments({ $or: [{ client: user._id }, { photographer: user._id }] }),
    SupportRequest.countDocuments({ user: user._id }),
  ]);

  res.json({ user: serializeUser(user), stats: { roomsCount, uploadsCount, commentsCount, bookingsCount, supportCount } });
});

export const updateAdminUser = asyncHandler(async (req, res) => {
  const user = await ensureTargetUser(req.params.userId);
  const { name, role, accountType, subscriptionStatus } = req.body;

  if (role !== undefined) {
    if (!userRoles.includes(role)) {
      throw new AppError("Choose a valid role.");
    }
    if (user.role === "admin" && role !== "admin") {
      await ensureCanDemoteOrDeleteAdmin(user, req.user);
    }
    user.role = role;
  }

  if (name !== undefined) {
    user.name = String(name).trim();
  }

  if (accountType !== undefined) {
    if (!accountTypes.includes(accountType)) {
      throw new AppError("Choose a valid account type.");
    }
    const nextAccount = resolveAccountType(accountType);
    user.accountType = nextAccount.accountType;
    user.subscriptionPlan = nextAccount.subscriptionPlan;
    user.subscriptionStatus = nextAccount.subscriptionStatus;
    user.trialEndsAt = nextAccount.trialEndsAt;
  }

  if (subscriptionStatus !== undefined) {
    if (!subscriptionStatuses.includes(subscriptionStatus)) {
      throw new AppError("Choose a valid subscription status.");
    }
    user.subscriptionStatus = subscriptionStatus;
  }

  await user.save();
  await logAdminAction(req.user, "update_user", "User", user._id, { role, accountType, subscriptionStatus });

  res.json({ message: "User updated.", user: serializeUser(user) });
});

export const blockAdminUser = asyncHandler(async (req, res) => {
  const user = await ensureTargetUser(req.params.userId);
  await ensureCanDemoteOrDeleteAdmin(user, req.user);
  user.isBlocked = true;
  user.blockedReason = String(req.body.reason || "").trim();
  user.blockedAt = new Date();
  user.blockedBy = req.user._id;
  await user.save();
  await logAdminAction(req.user, "block_user", "User", user._id, { reason: user.blockedReason });
  res.json({ message: "User blocked.", user: serializeUser(user) });
});

export const unblockAdminUser = asyncHandler(async (req, res) => {
  const user = await ensureTargetUser(req.params.userId);
  user.isBlocked = false;
  user.blockedReason = "";
  user.blockedAt = null;
  user.blockedBy = null;
  await user.save();
  await logAdminAction(req.user, "unblock_user", "User", user._id);
  res.json({ message: "User unblocked.", user: serializeUser(user) });
});

export const updateAdminUserSubscription = asyncHandler(async (req, res) => {
  const user = await ensureTargetUser(req.params.userId);
  const { accountType, subscriptionStatus = "active", trialEndsAt = null } = req.body;

  if (!accountTypes.includes(accountType)) {
    throw new AppError("Choose a valid account type.");
  }

  if (!subscriptionStatuses.includes(subscriptionStatus)) {
    throw new AppError("Choose a valid subscription status.");
  }

  const nextAccount = resolveAccountType(accountType);
  user.accountType = nextAccount.accountType;
  user.subscriptionPlan = nextAccount.subscriptionPlan;
  user.subscriptionStatus = subscriptionStatus;
  user.trialEndsAt = trialEndsAt || nextAccount.trialEndsAt;
  await user.save();
  await logAdminAction(req.user, "update_subscription", "User", user._id, { accountType, subscriptionStatus, trialEndsAt });

  res.json({ message: "Subscription updated.", user: serializeUser(user) });
});

export const addAdminUserDays = asyncHandler(async (req, res) => {
  const user = await ensureTargetUser(req.params.userId);
  const days = Math.max(Number(req.body.days || 0), 1);
  const baseDate = user.trialEndsAt && user.trialEndsAt > new Date() ? user.trialEndsAt : new Date();
  user.trialEndsAt = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
  user.subscriptionStatus = "trial";
  await user.save();
  await logAdminAction(req.user, "add_subscription_days", "User", user._id, { days, trialEndsAt: user.trialEndsAt });
  res.json({ message: `${days} day(s) added.`, user: serializeUser(user) });
});

export const deleteAdminUser = asyncHandler(async (req, res) => {
  const user = await ensureTargetUser(req.params.userId);
  await ensureCanDemoteOrDeleteAdmin(user, req.user);
  user.isDeleted = true;
  user.deletedAt = new Date();
  user.deletedBy = req.user._id;
  user.isBlocked = true;
  user.blockedReason = user.blockedReason || "Account deleted by administrator.";
  await user.save();
  await logAdminAction(req.user, "delete_user", "User", user._id);
  res.json({ message: "User soft-deleted.", user: serializeUser(user) });
});

export const listAdminRooms = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { search, visibility } = req.query;
  const query = {};

  if (visibility && ["public", "private"].includes(visibility)) {
    query.visibility = visibility;
  }

  if (search?.trim()) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const owners = await User.find({ $or: [{ name: regex }, { email: regex }] }).select("_id");
    query.$or = [{ title: regex }, { code: regex }, { owner: { $in: owners.map((owner) => owner._id) } }];
  }

  const [rooms, total] = await Promise.all([
    Room.find(query).populate("owner", "name email").populate("admins", "name email").populate("members", "name email").sort({ updatedAt: -1 }).skip(skip).limit(limit),
    Room.countDocuments(query),
  ]);

  res.json({ rooms: rooms.map(serializeRoom), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const getAdminRoom = asyncHandler(async (req, res) => {
  assertObjectId(req.params.roomId, "Room ID");
  const room = await Room.findById(req.params.roomId)
    .populate("owner", "name email")
    .populate("admins", "name email")
    .populate("members", "name email")
    .populate("uploads.uploadedBy", "name email")
    .populate("comments.author", "name email");

  if (!room) {
    throw new AppError("Room not found.", 404);
  }

  res.json({ room: serializeRoom(room) });
});

export const updateAdminRoom = asyncHandler(async (req, res) => {
  assertObjectId(req.params.roomId, "Room ID");
  const room = await Room.findById(req.params.roomId).populate("owner", "name email");

  if (!room) {
    throw new AppError("Room not found.", 404);
  }

  const { title, description, visibility } = req.body;
  if (title !== undefined) {
    room.title = String(title).trim();
  }
  if (description !== undefined) {
    room.description = String(description).trim();
  }
  if (visibility !== undefined) {
    if (!["public", "private"].includes(visibility)) {
      throw new AppError("Choose public or private visibility.");
    }
    room.visibility = visibility;
  }

  await room.save();
  await logAdminAction(req.user, "update_room", "Room", room._id, { title, visibility });
  res.json({ message: "Room updated.", room: serializeRoom(room) });
});

export const deleteAdminRoom = asyncHandler(async (req, res) => {
  assertObjectId(req.params.roomId, "Room ID");
  const room = await Room.findById(req.params.roomId);

  if (!room) {
    throw new AppError("Room not found.", 404);
  }

  const uploads = room.uploads || [];
  await Room.deleteOne({ _id: room._id });
  await RoomInvitation.deleteMany({ room: room._id });

  await Promise.allSettled(
    uploads.map((upload) => fs.unlink(path.resolve(env.uploadDir, path.basename(upload.filename || "")))),
  );

  await logAdminAction(req.user, "delete_room", "Room", room._id, { title: room.title, uploadsRemoved: uploads.length });
  res.json({ message: "Room deleted.", deletedRoomId: room._id });
});

export const listAdminUploads = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { roomId, uploaderId } = req.query;
  const query = {};

  if (roomId) {
    assertObjectId(roomId, "Room ID");
    query._id = roomId;
  }

  if (uploaderId) {
    assertObjectId(uploaderId, "Uploader ID");
    query["uploads.uploadedBy"] = uploaderId;
  }

  const rooms = await Room.find(query).populate("owner", "name email").populate("uploads.uploadedBy", "name email").sort({ updatedAt: -1 });
  const uploads = rooms.flatMap((room) =>
    room.uploads
      .filter((upload) => !uploaderId || upload.uploadedBy?._id?.toString() === uploaderId)
      .map((upload) => ({
        id: upload._id,
        filename: upload.filename,
        originalName: upload.originalName,
        url: upload.url,
        createdAt: upload.createdAt,
        updatedAt: upload.updatedAt,
        room: { id: room._id, title: room.title, code: room.code },
        owner: room.owner ? { id: room.owner._id, name: room.owner.name, email: room.owner.email } : null,
        uploadedBy: upload.uploadedBy ? { id: upload.uploadedBy._id, name: upload.uploadedBy.name, email: upload.uploadedBy.email } : null,
      })),
  );

  res.json({ uploads: uploads.slice(skip, skip + limit), pagination: { page, limit, total: uploads.length, pages: Math.ceil(uploads.length / limit) } });
});

export const deleteAdminUpload = asyncHandler(async (req, res) => {
  assertObjectId(req.params.photoId, "Photo ID");
  const room = await Room.findOne({ "uploads._id": req.params.photoId });

  if (!room) {
    throw new AppError("Photo not found.", 404);
  }

  const upload = room.uploads.id(req.params.photoId);
  const filename = upload?.filename || "";
  room.uploads.pull(req.params.photoId);
  await room.save();

  if (filename) {
    await fs.unlink(path.resolve(env.uploadDir, path.basename(filename))).catch(() => undefined);
  }

  await logAdminAction(req.user, "delete_upload", "Upload", req.params.photoId, { roomId: room._id, filename });
  res.json({ message: "Photo removed.", deletedPhotoId: req.params.photoId });
});

export const listAdminPhotographers = asyncHandler(async (req, res) => {
  req.query.plan = "photographer";
  return listAdminUsers(req, res);
});

export const getAdminPhotographer = getAdminUser;

export const updateAdminPhotographer = asyncHandler(async (req, res) => {
  const user = await ensureTargetUser(req.params.id);
  if (getPlanFeatures(user).accountType !== "photographer") {
    throw new AppError("Photographer not found.", 404);
  }

  const profileFields = [
    "displayName",
    "city",
    "location",
    "phone",
    "bio",
    "specialties",
    "priceRange",
    "portfolioImages",
    "servicePackages",
    "isAvailable",
    "availabilityLabel",
    "bookingPreferences",
    "communicationPreferences",
    "profilePhoto",
  ];

  const nextProfile = { ...(user.photographerProfile?.toObject?.() || user.photographerProfile || {}) };
  profileFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      nextProfile[field] = req.body[field];
    }
  });
  user.photographerProfile = nextProfile;
  await user.save();
  await logAdminAction(req.user, "update_photographer", "User", user._id);
  res.json({ message: "Photographer updated.", user: serializeUser(user) });
});

export const verifyAdminPhotographer = asyncHandler(async (req, res) => {
  const user = await ensureTargetUser(req.params.userId || req.params.id);
  const nextAccount = resolveAccountType("photographer");

  user.accountType = nextAccount.accountType;
  user.subscriptionPlan = nextAccount.subscriptionPlan;
  user.subscriptionStatus = "active";
  user.photographerProfile = {
    ...(user.photographerProfile?.toObject?.() || user.photographerProfile || {}),
    isAvailable: true,
  };

  await user.save();
  await logAdminAction(req.user, "verify_photographer", "User", user._id);
  res.json({ message: "Photographer verified.", user: serializeUser(user) });
});

export const listAdminBookingRequests = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { status, photographerId, clientId } = req.query;
  const query = {};

  if (status && bookingStatuses.includes(status)) {
    query.status = status;
  }
  if (photographerId) {
    assertObjectId(photographerId, "Photographer ID");
    query.photographer = photographerId;
  }
  if (clientId) {
    assertObjectId(clientId, "Client ID");
    query.client = clientId;
  }

  const [requests, total] = await Promise.all([
    BookingRequest.find(query).populate("client", "name email").populate("photographer", "name email photographerProfile").sort({ createdAt: -1 }).skip(skip).limit(limit),
    BookingRequest.countDocuments(query),
  ]);

  res.json({ bookingRequests: requests.map(serializeBooking), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const getAdminBookingRequest = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "Booking request ID");
  const request = await BookingRequest.findById(req.params.id).populate("client", "name email").populate("photographer", "name email photographerProfile");
  if (!request) {
    throw new AppError("Booking request not found.", 404);
  }
  res.json({ bookingRequest: serializeBooking(request) });
});

export const updateAdminBookingRequestStatus = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "Booking request ID");
  const { status } = req.body;
  if (!bookingStatuses.includes(status)) {
    throw new AppError("Choose a valid booking status.");
  }
  const request = await BookingRequest.findById(req.params.id).populate("client", "name email").populate("photographer", "name email photographerProfile");
  if (!request) {
    throw new AppError("Booking request not found.", 404);
  }
  request.status = status;
  await request.save();
  await logAdminAction(req.user, "update_booking_status", "BookingRequest", request._id, { status });
  res.json({ message: "Booking request updated.", bookingRequest: serializeBooking(request) });
});

export const deleteAdminBookingRequest = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "Booking request ID");
  const request = await BookingRequest.findByIdAndDelete(req.params.id);
  if (!request) {
    throw new AppError("Booking request not found.", 404);
  }
  await logAdminAction(req.user, "delete_booking_request", "BookingRequest", request._id);
  res.json({ message: "Booking request deleted.", deletedBookingRequestId: request._id });
});

export const listAdminSubscriptionRequests = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { status = "pending" } = req.query;
  const query = ["pending", "approved", "rejected"].includes(status) ? { status } : {};
  const [requests, total] = await Promise.all([
    AccountTypeRequest.find(query).populate("user", "name email accountType").populate("reviewedBy", "name").sort({ createdAt: -1 }).skip(skip).limit(limit),
    AccountTypeRequest.countDocuments(query),
  ]);
  res.json({ requests: requests.map(serializeAccountTypeRequest), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const approveAdminSubscriptionRequest = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "Request ID");
  const request = await AccountTypeRequest.findOne({ _id: req.params.id, status: "pending" }).populate("user", "name email accountType");
  if (!request) {
    throw new AppError("Pending account type request not found.", 404);
  }
  const user = await User.findById(request.user._id);
  const nextAccount = resolveAccountType(request.requestedType);
  user.accountType = nextAccount.accountType;
  user.subscriptionPlan = nextAccount.subscriptionPlan;
  user.subscriptionStatus = nextAccount.subscriptionStatus;
  user.trialEndsAt = nextAccount.trialEndsAt;
  await user.save();
  request.status = "approved";
  request.adminNote = String(req.body.adminNote || "").trim();
  request.reviewedAt = new Date();
  request.reviewedBy = req.user._id;
  await request.save();
  await request.populate([{ path: "user", select: "name email accountType" }, { path: "reviewedBy", select: "name" }]);
  await logAdminAction(req.user, "approve_subscription_request", "AccountTypeRequest", request._id, { userId: user._id, requestedType: request.requestedType });
  res.json({ message: "Subscription request approved.", request: serializeAccountTypeRequest(request) });
});

export const rejectAdminSubscriptionRequest = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "Request ID");
  const request = await AccountTypeRequest.findOne({ _id: req.params.id, status: "pending" }).populate("user", "name email accountType");
  if (!request) {
    throw new AppError("Pending account type request not found.", 404);
  }
  request.status = "rejected";
  request.adminNote = String(req.body.adminNote || "").trim();
  request.reviewedAt = new Date();
  request.reviewedBy = req.user._id;
  await request.save();
  await request.populate([{ path: "user", select: "name email accountType" }, { path: "reviewedBy", select: "name" }]);
  await logAdminAction(req.user, "reject_subscription_request", "AccountTypeRequest", request._id);
  res.json({ message: "Subscription request rejected.", request: serializeAccountTypeRequest(request) });
});

export const listAdminSupportRequests = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { status, category, priority } = req.query;
  const query = {};
  if (status && supportStatuses.includes(status)) query.status = status;
  if (category) query.category = category;
  if (priority && supportPriorities.includes(priority)) query.priority = priority;
  const [requests, total] = await Promise.all([
    SupportRequest.find(query).populate("user", "name email").populate("resolvedBy", "name").sort({ updatedAt: -1 }).skip(skip).limit(limit),
    SupportRequest.countDocuments(query),
  ]);
  res.json({ requests: requests.map(serializeSupport), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const getAdminSupportRequest = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "Support request ID");
  const request = await SupportRequest.findById(req.params.id).populate("user", "name email").populate("resolvedBy", "name");
  if (!request) throw new AppError("Support request not found.", 404);
  res.json({ request: serializeSupport(request) });
});

export const updateAdminSupportRequest = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "Support request ID");
  const request = await SupportRequest.findById(req.params.id).populate("user", "name email").populate("resolvedBy", "name");
  if (!request) throw new AppError("Support request not found.", 404);
  const { status, priority, adminNote } = req.body;
  if (status !== undefined) {
    if (!supportStatuses.includes(status)) throw new AppError("Choose a valid support status.");
    request.status = status;
    if (["resolved", "closed"].includes(status)) {
      request.resolvedAt = new Date();
      request.resolvedBy = req.user._id;
    }
  }
  if (priority !== undefined) {
    if (!supportPriorities.includes(priority)) throw new AppError("Choose a valid support priority.");
    request.priority = priority;
  }
  if (adminNote !== undefined) request.adminNote = String(adminNote).trim();
  await request.save();
  await request.populate("resolvedBy", "name");
  await logAdminAction(req.user, "update_support_request", "SupportRequest", request._id, { status, priority });
  res.json({ message: "Support request updated.", request: serializeSupport(request) });
});

export const getAdminAiSummary = asyncHandler(async (_req, res) => {
  const settings = await getSettingsDocument();
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const [totalMessages, monthlyMessages, tokens] = await Promise.all([
    AiUsageLog.countDocuments(),
    AiUsageLog.countDocuments({ createdAt: { $gte: monthStart } }),
    AiUsageLog.aggregate([{ $group: { _id: null, tokens: { $sum: "$estimatedTokens" } } }]),
  ]);
  res.json({
    configured: Boolean(env.openAiApiKey),
    assistantEnabled: settings.assistantEnabled,
    limits: {
      standard: settings.assistantMonthlyMessageLimitStandard,
      premium: settings.assistantMonthlyMessageLimitPremium,
      photographer: settings.assistantMonthlyMessageLimitPhotographer,
    },
    tokenLimits: {
      standard: settings.assistantMonthlyTokenLimitStandard,
      premium: settings.assistantMonthlyTokenLimitPremium,
      photographer: settings.assistantMonthlyTokenLimitPhotographer,
    },
    usage: { totalMessages, monthlyMessages, estimatedTokens: tokens[0]?.tokens || 0 },
  });
});

export const listAdminAiUsage = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const [logs, total] = await Promise.all([
    AiUsageLog.find().populate("user", "name email accountType isBlocked").sort({ createdAt: -1 }).skip(skip).limit(limit),
    AiUsageLog.countDocuments(),
  ]);
  res.json({
    usage: logs.map((log) => ({
      id: log._id,
      messageCount: log.messageCount,
      estimatedTokens: log.estimatedTokens,
      endpoint: log.endpoint,
      context: log.context,
      createdAt: log.createdAt,
      user: log.user ? { id: log.user._id, name: log.user.name, email: log.user.email, accountType: log.user.accountType, isBlocked: log.user.isBlocked } : null,
    })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const updateAdminAiSettings = asyncHandler(async (req, res) => {
  const settings = await getSettingsDocument();
  [
    "assistantEnabled",
    "assistantMonthlyMessageLimitStandard",
    "assistantMonthlyMessageLimitPremium",
    "assistantMonthlyMessageLimitPhotographer",
    "assistantMonthlyTokenLimitStandard",
    "assistantMonthlyTokenLimitPremium",
    "assistantMonthlyTokenLimitPhotographer",
  ].forEach((key) => {
    if (req.body[key] !== undefined) settings[key] = req.body[key];
  });
  settings.updatedBy = req.user._id;
  await settings.save();
  await logAdminAction(req.user, "update_ai_settings", "PlatformSettings", settings._id);
  res.json({ message: "AI settings updated.", settings });
});

export const getAdminSettings = asyncHandler(async (_req, res) => {
  const settings = await getSettingsDocument();
  res.json({ settings, secrets: { openAiApiKeyConfigured: Boolean(env.openAiApiKey) } });
});

export const updateAdminSettings = asyncHandler(async (req, res) => {
  const settings = await getSettingsDocument();
  const allowed = [
    "platformName",
    "maintenanceMode",
    "registrationEnabled",
    "assistantEnabled",
    "standardRoomLimit",
    "premiumPrivateRoomsEnabled",
    "photographerMarketplaceEnabled",
    "maxUploadSizeMb",
    "supportEmail",
    "contactText",
    "assistantMonthlyMessageLimitStandard",
    "assistantMonthlyMessageLimitPremium",
    "assistantMonthlyMessageLimitPhotographer",
    "assistantMonthlyTokenLimitStandard",
    "assistantMonthlyTokenLimitPremium",
    "assistantMonthlyTokenLimitPhotographer",
  ];
  allowed.forEach((key) => {
    if (req.body[key] !== undefined) settings[key] = req.body[key];
  });
  settings.updatedBy = req.user._id;
  await settings.save();
  await logAdminAction(req.user, "change_platform_settings", "PlatformSettings", settings._id);
  res.json({ message: "Platform settings updated.", settings, secrets: { openAiApiKeyConfigured: Boolean(env.openAiApiKey) } });
});

export const listAdminAuditLogs = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { action, adminId } = req.query;
  const query = {};
  if (action?.trim()) query.action = action.trim();
  if (adminId) {
    assertObjectId(adminId, "Admin ID");
    query.admin = adminId;
  }
  const [logs, total] = await Promise.all([
    AdminAuditLog.find(query).populate("admin", "name email").sort({ createdAt: -1 }).skip(skip).limit(limit),
    AdminAuditLog.countDocuments(query),
  ]);
  res.json({
    logs: logs.map((log) => ({
      id: log._id,
      action: log.action,
      targetType: log.targetType,
      targetId: log.targetId,
      metadata: log.metadata,
      createdAt: log.createdAt,
      admin: log.admin ? { id: log.admin._id, name: log.admin.name, email: log.admin.email } : null,
    })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});
