import mongoose from "mongoose";
import crypto from "crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";
import { BookingRequest } from "../models/BookingRequest.js";
import { Friendship } from "../models/Friendship.js";
import { PhotographerInterest } from "../models/PhotographerInterest.js";
import { Room } from "../models/Room.js";
import { RoomInvitation } from "../models/RoomInvitation.js";
import { User } from "../models/User.js";
import { getPlanFeatures } from "../services/subscriptionService.js";
import { AppError } from "../utils/appError.js";
import { generateRoomCode, getMonthWindow } from "../utils/room.js";
import { actions as actionNames } from "./assistantSchemas.js";

function asId(value) {
  if (!value) {
    return "";
  }

  if (typeof value === "object") {
    return String(value.id || value._id || value.email || value.name || "");
  }

  return String(value);
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function serializeUser(user) {
  const profile = user.photographerProfile || {};

  return {
    id: user._id,
    name: profile.displayName || user.name,
    userName: user.name,
    role: user.role,
    city: profile.city || profile.location || "",
    specialties: profile.specialties || [],
    rating: profile.rating || 0,
    priceRange: profile.priceRange || "",
  };
}

function serializeRoom(room, currentUserId) {
  const ownerId = room.owner?._id?.toString?.() || room.owner?.toString?.();
  const adminIds = room.admins?.map((admin) => admin._id?.toString?.() || admin?.toString?.()) || [];
  const memberIds = room.members?.map((member) => member._id?.toString?.() || member?.toString?.()) || [];

  return {
    id: room._id,
    title: room.title,
    name: room.title,
    description: room.description,
    eventDate: room.eventDate,
    visibility: room.visibility,
    code: room.code,
    owner: room.owner,
    membersCount: new Set([ownerId, ...adminIds, ...memberIds].filter(Boolean)).size,
    uploadsCount: room.uploads?.length || 0,
    isOwner: ownerId === currentUserId,
    isAdmin: adminIds.includes(currentUserId),
  };
}

function serializeFriendship(friendship, currentUserId) {
  const isRequester = friendship.requester._id.toString() === currentUserId;

  return {
    id: friendship._id,
    status: friendship.status,
    direction: isRequester ? "sent" : "received",
    user: serializeUser(isRequester ? friendship.receiver : friendship.requester),
    requester: serializeUser(friendship.requester),
    receiver: serializeUser(friendship.receiver),
  };
}

function serializeBookingRequest(request) {
  return {
    id: request._id,
    status: request.status,
    eventType: request.eventType,
    eventDate: request.eventDate,
    location: request.location,
    message: request.message,
    client: request.client ? serializeUser(request.client) : null,
    photographer: request.photographer ? serializeUser(request.photographer) : null,
  };
}

function buildEventDate(room = {}) {
  const date = room.date || room.eventDate;
  const time = room.time || room.eventTime;

  if (!date) {
    return null;
  }

  return time ? new Date(`${date}T${time}`) : new Date(date);
}

async function generateUniqueRoomCode() {
  let code = generateRoomCode();

  while (await Room.findOne({ code })) {
    code = generateRoomCode();
  }

  return code;
}

async function findAccessibleRoom(user, roomRef) {
  const ref = asId(roomRef).trim();
  const query = mongoose.Types.ObjectId.isValid(ref)
    ? { _id: ref }
    : { title: { $regex: `^${escapeRegex(ref)}$`, $options: "i" } };

  const rooms = await Room.find({
    ...query,
    $or: [{ owner: user._id }, { members: user._id }, { admins: user._id }, { visibility: "public" }],
  })
    .populate("owner", "name role")
    .populate("admins", "name role")
    .populate("members", "name role")
    .populate("uploads.uploadedBy", "name role")
    .populate("comments.author", "name role");

  if (!rooms.length) {
    throw new AppError("I could not find a room you can access with that name or ID.", 404);
  }

  if (rooms.length > 1) {
    throw new AppError("I found multiple rooms with that name. Please provide the room ID or a more specific name.");
  }

  return rooms[0];
}

function ensureRoomManager(room, user) {
  const userId = user._id.toString();
  const ownerId = room.owner?._id?.toString?.() || room.owner?.toString?.();
  const adminIds = room.admins?.map((admin) => admin._id?.toString?.() || admin?.toString?.()) || [];

  if (ownerId !== userId && !adminIds.includes(userId)) {
    throw new AppError("Only the room owner or an admin can do this action.", 403);
  }
}

function ensureRoomOwner(room, user) {
  const ownerId = room.owner?._id?.toString?.() || room.owner?.toString?.();

  if (ownerId !== user._id.toString()) {
    throw new AppError("Only the room owner can do this action.", 403);
  }
}

async function findSingleUserByRef(userRef, filters = {}) {
  const ref = asId(userRef).trim();

  if (!ref) {
    throw new AppError("Please provide the person name, email, or ID.");
  }

  const query = mongoose.Types.ObjectId.isValid(ref)
    ? { _id: ref }
    : ref.includes("@")
      ? { email: ref.toLowerCase() }
      : { name: { $regex: `^${escapeRegex(ref)}$`, $options: "i" } };

  const users = await User.find({ ...query, ...filters }).select("name email role photographerProfile createdAt subscriptionPlan");

  if (!users.length) {
    throw new AppError("I could not find that user.");
  }

  if (users.length > 1) {
    throw new AppError("I found multiple matching users. Please use the email address or user ID.");
  }

  return users[0];
}

async function findAcceptedFriend(user, friendRef) {
  const friend = await findSingleUserByRef(friendRef, { _id: { $ne: user._id } });
  const friendship = await Friendship.findOne({
    status: "accepted",
    $or: [
      { requester: user._id, receiver: friend._id },
      { requester: friend._id, receiver: user._id },
    ],
  });

  if (!friendship) {
    throw new AppError(`${friend.name} is not an accepted friend yet.`);
  }

  return friend;
}

async function findFriendRequest(user, requestRef) {
  const ref = asId(requestRef).trim();

  if (mongoose.Types.ObjectId.isValid(ref)) {
    return Friendship.findById(ref).populate([
      { path: "requester", select: "name email role photographerProfile" },
      { path: "receiver", select: "name email role photographerProfile" },
    ]);
  }

  const otherUser = await findSingleUserByRef(ref, { _id: { $ne: user._id } });

  return Friendship.findOne({
    status: "pending",
    requester: otherUser._id,
    receiver: user._id,
  }).populate([
    { path: "requester", select: "name email role photographerProfile" },
    { path: "receiver", select: "name email role photographerProfile" },
  ]);
}

async function findPhotographer(photographerRef) {
  return findSingleUserByRef(photographerRef, { accountType: "photographer" });
}

async function findBookingRequest(user, requestRef) {
  const ref = asId(requestRef).trim();
  const query = mongoose.Types.ObjectId.isValid(ref)
    ? { _id: ref }
    : { eventType: { $regex: `^${escapeRegex(ref)}$`, $options: "i" } };

  const requests = await BookingRequest.find({
    ...query,
    $or: [{ client: user._id }, { photographer: user._id }],
  }).populate([
    { path: "client", select: "name email role photographerProfile" },
    { path: "photographer", select: "name email role photographerProfile" },
  ]);

  if (!requests.length) {
    throw new AppError("I could not find that booking request.");
  }

  if (requests.length > 1) {
    throw new AppError("I found multiple booking requests. Please provide the booking request ID.");
  }

  return requests[0];
}

async function ensureCanCreateRoom(user, visibility) {
  const features = getPlanFeatures(user);

  if (visibility === "private" && !features.canCreatePrivateRooms) {
    throw new AppError("Private rooms are included with the Premium User account type.", 403);
  }

  if (features.roomLimit) {
    const { start, end } = getMonthWindow();
    const roomCount = await Room.countDocuments({
      owner: user._id,
      createdAt: { $gte: start, $lt: end },
    });

    if (roomCount >= features.roomLimit) {
      throw new AppError("The Standard User room creation limit has been reached. Select Premium User for unlimited creation.", 403);
    }
  }
}

function allowAuthenticated({ user }) {
  if (!user?._id) {
    throw new AppError("Authentication required.", 401);
  }

  return true;
}

async function canCreateRoom({ user, data }) {
  const visibility = data.room?.privacy === "private" ? "private" : "public";
  await ensureCanCreateRoom(user, visibility);
}

async function canManageRoom({ user, data }) {
  const room = await findAccessibleRoom(user, data.roomRef);
  ensureRoomManager(room, user);
}

async function canOwnRoom({ user, data }) {
  const room = await findAccessibleRoom(user, data.roomRef);
  ensureRoomOwner(room, user);
}

async function listRooms({ user }) {
  const rooms = await Room.find({ $or: [{ owner: user._id }, { members: user._id }, { admins: user._id }] })
    .populate("owner", "name role")
    .sort({ updatedAt: -1 });

  return {
    message: rooms.length ? `I found ${rooms.length} room(s).` : "You do not have any rooms yet.",
    result: { rooms: rooms.map((room) => serializeRoom(room, user._id.toString())) },
  };
}

async function createRoom({ user, data }) {
  const roomData = data.room || {};
  const visibility = roomData.privacy === "private" ? "private" : "public";

  await ensureCanCreateRoom(user, visibility);

  const room = await Room.create({
    title: roomData.name.trim(),
    description: roomData.description?.trim() || "",
    eventDate: buildEventDate(roomData),
    visibility,
    code: await generateUniqueRoomCode(),
    owner: user._id,
    admins: [],
    members: [],
  });

  await room.populate("owner", "name role");

  return {
    message: `Done. I created the room "${room.title}".`,
    refresh: ["rooms"],
    data: {
      roomId: room._id,
      roomName: room.title,
    },
    result: { room: serializeRoom(room, user._id.toString()) },
  };
}

async function createRoomAndInviteFriends({ user, data }) {
  const created = await createRoom({ user, data });
  const room = await findAccessibleRoom(user, created.result.room.id);
  const friends = Array.isArray(data.friends) ? data.friends : [data.friends];
  const invitations = [];
  const failedInvites = [];

  for (const friendRef of friends.filter(Boolean)) {
    try {
      const friend = await findAcceptedFriend(user, friendRef);
      const friendId = friend._id.toString();
      const existingMemberIds = [
        room.owner._id.toString(),
        ...room.admins.map((admin) => admin._id.toString()),
        ...room.members.map((member) => member._id.toString()),
      ];

      if (existingMemberIds.includes(friendId)) {
        throw new AppError(`${friend.name} already has access to this room.`);
      }

      const invitation = await RoomInvitation.findOneAndUpdate(
        { room: room._id, invitee: friend._id },
        { inviter: user._id, status: "pending", respondedAt: null },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      ).populate([
        { path: "room", select: "title visibility code" },
        { path: "inviter", select: "name role" },
        { path: "invitee", select: "name role" },
      ]);

      invitations.push(invitation);
    } catch (error) {
      failedInvites.push({ friend: friendRef, reason: error.message });
    }
  }

  const invitedNames = invitations.map((invitation) => invitation.invitee?.name).filter(Boolean);
  const failureMessage = failedInvites.length
    ? `I could not invite ${failedInvites.map((item) => item.friend).join(", ")} because this friend was not found, is not an accepted friend, or already has access.`
    : "";
  const inviteMessage = invitedNames.length ? `I also invited ${invitedNames.join(", ")}.` : "";
  const suffix = [inviteMessage, failureMessage].filter(Boolean).join(" ");

  return {
    message: `Done. I created the room "${created.result.room.name}".${suffix ? ` ${suffix}` : ""}`,
    refresh: ["rooms", "invitations"],
    data: {
      roomId: created.result.room.id,
      roomName: created.result.room.name,
      invitedFriends: invitedNames,
      failedInvites,
    },
    result: {
      room: created.result.room,
      invitations,
      failedInvites,
    },
  };
}

async function updateRoom({ user, data }) {
  const room = await findAccessibleRoom(user, data.roomRef);
  ensureRoomOwner(room, user);

  const updates = data.room || {};
  const nextVisibility = updates.privacy || updates.visibility;

  if (updates.name) {
    room.title = updates.name.trim();
  }

  if (updates.description !== undefined) {
    room.description = String(updates.description || "").trim();
  }

  if (updates.date || updates.eventDate || updates.time) {
    room.eventDate = buildEventDate(updates);
  }

  if (nextVisibility) {
    if (!["public", "private"].includes(nextVisibility)) {
      throw new AppError("Room privacy must be public or private.");
    }

    await ensureCanCreateRoom(user, nextVisibility);
    room.visibility = nextVisibility;
  }

  await room.save();

  return {
    message: `Done. I updated the room "${room.title}".`,
    refresh: ["rooms"],
    data: {
      roomId: room._id,
      roomName: room.title,
    },
    result: { room: serializeRoom(room, user._id.toString()) },
  };
}

async function deleteRoom({ user, data }) {
  const room = await findAccessibleRoom(user, data.roomRef);
  ensureRoomOwner(room, user);
  await Room.deleteOne({ _id: room._id });

  return {
    message: `Done. I deleted the room "${room.title}".`,
    refresh: ["rooms"],
    data: { deletedRoomId: room._id },
    result: { deletedRoomId: room._id },
  };
}

async function showRoomDetails({ user, data }) {
  const room = await findAccessibleRoom(user, data.roomRef);

  return {
    message: `Here are the details for "${room.title}".`,
    result: { room: serializeRoom(room, user._id.toString()), comments: room.comments, uploads: room.uploads },
  };
}

async function inviteFriends({ user, data }) {
  const room = await findAccessibleRoom(user, data.roomRef);
  ensureRoomManager(room, user);

  const friends = Array.isArray(data.friends) ? data.friends : [data.friends];
  const invitations = [];

  for (const friendRef of friends) {
    const friend = await findAcceptedFriend(user, friendRef);
    const friendId = friend._id.toString();
    const existingMemberIds = [
      room.owner._id.toString(),
      ...room.admins.map((admin) => admin._id.toString()),
      ...room.members.map((member) => member._id.toString()),
    ];

    if (existingMemberIds.includes(friendId)) {
      throw new AppError(`${friend.name} already has access to this room.`);
    }

    const invitation = await RoomInvitation.findOneAndUpdate(
      { room: room._id, invitee: friend._id },
      { inviter: user._id, status: "pending", respondedAt: null },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).populate([
      { path: "room", select: "title visibility code" },
      { path: "inviter", select: "name role" },
      { path: "invitee", select: "name role" },
    ]);

    invitations.push(invitation);
  }

  return {
    message: `Invitation${invitations.length > 1 ? "s" : ""} sent for "${room.title}".`,
    refresh: ["invitations", "rooms"],
    data: {
      roomId: room._id,
      invitedFriends: invitations.map((invitation) => invitation.invitee?.name).filter(Boolean),
    },
    result: { invitations },
  };
}

async function searchFriends({ user, data }) {
  const query = String(data.query || "").trim();
  const regex = new RegExp(escapeRegex(query), "i");
  const users = await User.find({
    _id: { $ne: user._id },
    $or: [{ name: regex }, { email: regex }],
  })
    .select("name role photographerProfile")
    .limit(12);

  return {
    message: users.length ? `I found ${users.length} matching user(s).` : "I did not find matching users.",
    result: { users: users.map(serializeUser) },
  };
}

async function listFriends({ user }) {
  const friendships = await Friendship.find({
    $or: [{ requester: user._id }, { receiver: user._id }],
  })
    .populate("requester", "name role photographerProfile")
    .populate("receiver", "name role photographerProfile")
    .sort({ updatedAt: -1 });

  const serialized = friendships.map((friendship) => serializeFriendship(friendship, user._id.toString()));

  return {
    message: `You have ${serialized.filter((item) => item.status === "accepted").length} accepted friend(s).`,
    result: {
      friends: serialized.filter((item) => item.status === "accepted"),
      pendingReceived: serialized.filter((item) => item.status === "pending" && item.direction === "received"),
      pendingSent: serialized.filter((item) => item.status === "pending" && item.direction === "sent"),
    },
  };
}

async function sendFriendRequest({ user, data }) {
  const receiver = await findSingleUserByRef(data.friend, { _id: { $ne: user._id } });
  const existing = await Friendship.findOne({
    $or: [
      { requester: user._id, receiver: receiver._id },
      { requester: receiver._id, receiver: user._id },
    ],
  });

  if (existing?.status === "accepted") {
    throw new AppError("You are already friends with this user.", 409);
  }

  if (existing?.status === "pending") {
    throw new AppError("A friend request is already pending with this user.", 409);
  }

  const friendship =
    existing ||
    new Friendship({
      requester: user._id,
      receiver: receiver._id,
      status: "pending",
    });

  friendship.requester = user._id;
  friendship.receiver = receiver._id;
  friendship.status = "pending";
  await friendship.save();
  await friendship.populate([
    { path: "requester", select: "name role photographerProfile" },
    { path: "receiver", select: "name role photographerProfile" },
  ]);

  return {
    message: `Friend request sent to ${receiver.name}.`,
    result: { friendship: serializeFriendship(friendship, user._id.toString()) },
  };
}

async function updateFriendRequest({ user, data, status }) {
  const friendship = await findFriendRequest(user, data.friendRequest);

  if (!friendship) {
    throw new AppError("I could not find a pending friend request from that person.", 404);
  }

  if (friendship.receiver._id.toString() !== user._id.toString()) {
    throw new AppError("Only the recipient can manage this friend request.", 403);
  }

  friendship.status = status;
  await friendship.save();

  return {
    message: `Friend request ${status}.`,
    result: { friendship: serializeFriendship(friendship, user._id.toString()) },
  };
}

async function showPhotos({ user, data }) {
  const room = await findAccessibleRoom(user, data.roomRef);

  return {
    message: room.uploads.length ? `I found ${room.uploads.length} photo(s) in "${room.title}".` : `There are no photos in "${room.title}" yet.`,
    result: {
      room: serializeRoom(room, user._id.toString()),
      photos: room.uploads.map((photo) => ({
        id: photo._id,
        originalName: photo.originalName,
        url: photo.url,
        uploadedBy: photo.uploadedBy ? serializeUser(photo.uploadedBy) : null,
      })),
    },
  };
}

async function deleteMyPhoto({ user, data }) {
  const room = await findAccessibleRoom(user, data.roomRef);
  const photoRef = asId(data.photoRef).trim();
  const photo = room.uploads.find(
    (upload) =>
      upload._id.toString() === photoRef ||
      upload.originalName?.toLowerCase() === photoRef.toLowerCase() ||
      upload.filename?.toLowerCase() === photoRef.toLowerCase(),
  );

  if (!photo) {
    throw new AppError("I could not find that photo in this room.");
  }

  if (photo.uploadedBy?._id?.toString?.() !== user._id.toString()) {
    throw new AppError("You can only delete photos that you uploaded.", 403);
  }

  room.uploads.pull(photo._id);
  await room.save();
  await fs.unlink(path.resolve(env.uploadDir, path.basename(photo.filename))).catch((error) => {
    if (error.code !== "ENOENT") {
      throw error;
    }
  });

  return {
    message: "Your photo was deleted from the room.",
    result: { deletedPhotoId: photo._id, roomId: room._id },
  };
}

async function downloadRoomPhotos({ user, data }) {
  const room = await findAccessibleRoom(user, data.roomRef);

  return {
    message: `You can download photos from "${room.title}" using the room download link.`,
    result: { downloadUrl: `/api/rooms/${room._id}/download`, roomId: room._id },
  };
}

async function commentOnPhoto({ user, data }) {
  const room = await findAccessibleRoom(user, data.roomRef);
  room.comments.push({ message: String(data.message).trim(), author: user._id });
  await room.save();

  return {
    message: `Comment added in "${room.title}".`,
    result: { comments: room.comments },
  };
}

async function searchPhotographers({ data }) {
  const filters = { accountType: "photographer" };
  const query = data.query || {};

  if (query.location) {
    filters.$or = [
      { "photographerProfile.location": { $regex: query.location, $options: "i" } },
      { "photographerProfile.city": { $regex: query.location, $options: "i" } },
    ];
  }

  if (query.eventType) {
    filters["photographerProfile.specialties"] = { $elemMatch: { $regex: query.eventType, $options: "i" } };
  }

  const photographers = await User.find(filters)
    .select("name photographerProfile createdAt subscriptionPlan")
    .sort({ "photographerProfile.rating": -1, createdAt: -1 })
    .limit(12);

  return {
    message: photographers.length ? `I found ${photographers.length} photographer(s).` : "I did not find matching photographers.",
    result: { photographers: photographers.map(serializeUser) },
  };
}

async function suggestPhotographers({ data }) {
  const filters = { accountType: "photographer" };
  const query = data.query || {};

  if (query.eventType) {
    filters["photographerProfile.specialties"] = { $elemMatch: { $regex: escapeRegex(query.eventType), $options: "i" } };
  }

  if (query.location) {
    filters.$or = [
      { "photographerProfile.location": { $regex: escapeRegex(query.location), $options: "i" } },
      { "photographerProfile.city": { $regex: escapeRegex(query.location), $options: "i" } },
    ];
  }

  const photographers = await User.find(filters)
    .select("name photographerProfile createdAt subscriptionPlan")
    .sort({ "photographerProfile.rating": -1, createdAt: -1 })
    .limit(5);
  const serialized = photographers.map(serializeUser);

  if (!serialized.length) {
    return {
      message: "I could not find matching photographers in the platform.",
      result: { photographers: [] },
    };
  }

  const eventText = query.eventType ? ` for ${query.eventType}` : "";
  const lines = serialized.map((photographer, index) => {
    const specialties = photographer.specialties?.length ? photographer.specialties.join(", ") : "general events";
    const city = photographer.city || "location not listed";
    const rating = photographer.rating ? `, rating ${photographer.rating}/5` : "";
    return `${index + 1}. ${photographer.name} - ${specialties}, ${city}${rating}`;
  });

  return {
    message: `I found ${serialized.length} photographer${serialized.length > 1 ? "s" : ""} that may fit${eventText}:\n${lines.join("\n")}\n\nDo you want me to open one profile, save a photographer, or send a booking request?`,
    result: { photographers: serialized },
  };
}

async function showPhotographerProfile({ data }) {
  const photographer = await findPhotographer(data.photographer);

  return {
    message: `Here is ${photographer.photographerProfile?.displayName || photographer.name}'s profile.`,
    result: { photographer: serializeUser(photographer), profile: photographer.photographerProfile },
  };
}

async function savePhotographer({ user, data, action }) {
  const photographer = await findPhotographer(data.photographer);
  const interest = await PhotographerInterest.findOneAndUpdate(
    { user: user._id, photographer: photographer._id },
    { $set: { action } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  return {
    message: `Photographer ${action === "skipped" ? "skipped" : "saved"} successfully.`,
    refresh: ["photographers"],
    data: { photographerId: photographer._id, action },
    result: { photographer: serializeUser(photographer), interest: interest.action },
  };
}

async function sendBookingRequest({ user, data }) {
  const photographer = await findPhotographer(data.photographer);
  const booking = data.booking || {};

  const bookingRequest = await BookingRequest.create({
    client: user._id,
    photographer: photographer._id,
    eventType: booking.eventType.trim(),
    eventDate: booking.eventDate || null,
    location: booking.location?.trim() || "",
    message: booking.message?.trim() || "",
  });

  return {
    message: `Booking request sent to ${photographer.photographerProfile?.displayName || photographer.name}.`,
    refresh: ["bookings", "photographers"],
    data: { bookingRequestId: bookingRequest._id, photographerId: photographer._id },
    result: { bookingRequest: serializeBookingRequest({ ...bookingRequest.toObject(), photographer }) },
  };
}

async function listBookings({ user }) {
  const requests = await BookingRequest.find({
    $or: [{ client: user._id }, { photographer: user._id }],
  })
    .populate("client", "name role photographerProfile")
    .populate("photographer", "name role photographerProfile")
    .sort({ createdAt: -1 });

  return {
    message: requests.length ? `I found ${requests.length} booking request(s).` : "You do not have booking requests yet.",
    result: { bookingRequests: requests.map(serializeBookingRequest) },
  };
}

async function updateBookingRequest({ user, data }) {
  if (!["accepted", "rejected", "completed"].includes(data.status)) {
    throw new AppError("Booking request status must be accepted, rejected, or completed.");
  }

  const request = await findBookingRequest(user, data.bookingRequest);

  if (request.photographer._id.toString() !== user._id.toString()) {
    throw new AppError("Only the photographer can manage this booking request.", 403);
  }

  request.status = data.status;
  await request.save();

  return {
    message: `Booking request ${data.status}.`,
    refresh: ["bookings"],
    data: { bookingRequestId: request._id, status: data.status },
    result: { bookingRequest: serializeBookingRequest(request) },
  };
}

async function showDashboard({ user }) {
  const rooms = await Room.find({ $or: [{ owner: user._id }, { members: user._id }, { admins: user._id }] }).limit(6);
  const pendingFriendRequests = await Friendship.countDocuments({ receiver: user._id, status: "pending" });
  const pendingRoomInvitations = await RoomInvitation.countDocuments({ invitee: user._id, status: "pending" });
  const photographerCount = await User.countDocuments({ accountType: "photographer" });

  return {
    message: "Here is your PixRoom+ dashboard summary.",
    result: {
      stats: {
        roomsCount: rooms.length,
        uploadsCount: rooms.reduce((sum, room) => sum + room.uploads.length, 0),
        availablePhotographers: photographerCount,
        pendingInvites: pendingFriendRequests + pendingRoomInvitations,
      },
      rooms: rooms.map((room) => serializeRoom(room, user._id.toString())),
    },
  };
}

async function showNotifications({ user }) {
  const friendRequests = await Friendship.find({ receiver: user._id, status: "pending" }).populate([
    { path: "requester", select: "name role photographerProfile" },
    { path: "receiver", select: "name role photographerProfile" },
  ]);
  const roomInvitations = await RoomInvitation.find({ invitee: user._id, status: "pending" })
    .populate("room", "title visibility code")
    .populate("inviter", "name role");

  return {
    message: `You have ${friendRequests.length + roomInvitations.length} pending notification(s).`,
    result: { friendRequests: friendRequests.map((item) => serializeFriendship(item, user._id.toString())), roomInvitations },
  };
}

function showCurrentPlan({ user }) {
  const accountType = getPlanFeatures(user).accountType;
  return {
    message: `Your current account type is ${accountType}.`,
    result: {
      account: {
        accountType,
        features: getPlanFeatures(user),
      },
    },
  };
}

function explainPremiumFeatures() {
  return {
    message:
      "Premium User includes private rooms and the PixRoom+ Assistant. Photographer includes a professional marketplace profile and booking request tools. Account type switching is demonstrative; no payment is collected.",
    result: null,
  };
}

function guideUser({ data }) {
  const helpByTopic = {
    create_room:
      "Open Rooms and choose Create Room. Enter an event name, choose public or private access where your account type allows it, then save the room.",
    invite_friends:
      "Open a room you manage and choose Invite friends. You can invite people from your accepted friends list and track their response.",
    upload_photo:
      "Open an accessible room, choose Upload photos, select image files, and submit. Uploading is available only when you have access to that room.",
    download_photo:
      "Open a room gallery to download one photo, or select photos and choose Download selected. Download all prepares a ZIP of photos you can access.",
    join_room:
      "Open Rooms, choose Join by code, enter the room code, and submit. Private rooms still require permitted access.",
    account_settings: "Open Settings to update your profile details and review your account type.",
  };

  return {
    message:
      helpByTopic[data.topic] ||
      "I am not sure what you mean. Do you want help with rooms, photos, invitations, photographers, account settings, or premium access?",
    result: null,
  };
}

function clearConversation() {
  return {
    message: "Conversation cleared.",
    result: { clearConversation: true },
  };
}

function explainCapabilities() {
  return {
    message:
      "I can help with PixRoom+ rooms, photos, invitations, friends, photographers, bookings, account settings, account types, and platform usage. I cannot answer unrelated questions. For important changes, I ask for confirmation first.",
    result: null,
  };
}

function refuseOutOfScope() {
  return {
    message:
      "Sorry, I can only help you with PixRoom+ features such as rooms, photos, invitations, friends, photographers, bookings, account settings, and platform usage.",
    result: null,
  };
}

function openSecuritySettings() {
  return {
    message: "I opened the Security settings for you.",
    uiAction: { type: "OPEN_SETTINGS_TAB", tab: "security" },
    result: null,
  };
}

function openChangePasswordModal() {
  return {
    message:
      "I opened the secure password update form. Please enter your current password and new password there. Do not send passwords in the chat.",
    uiAction: { type: "OPEN_MODAL", modal: "CHANGE_PASSWORD", tab: "security" },
    result: null,
  };
}

function openEnableTwoFactorModal() {
  return {
    message:
      "I opened the secure two-factor authentication setup. Follow the steps in the form to enable it. Do not send passwords or OTP codes in the chat.",
    uiAction: { type: "OPEN_MODAL", modal: "ENABLE_2FA", tab: "security" },
    result: null,
  };
}

function openDisableTwoFactorModal() {
  return {
    message:
      "I opened the secure two-factor authentication disable form. Enter your password and authenticator code there. Do not send passwords or OTP codes in the chat.",
    uiAction: { type: "OPEN_MODAL", modal: "DISABLE_2FA", tab: "security" },
    result: null,
  };
}

function getCurrentSession(req) {
  const authHeader = req?.headers?.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  const sessionId = token ? crypto.createHash("sha256").update(token).digest("hex").slice(0, 16) : "current";

  return {
    id: sessionId,
    device: req?.headers?.["user-agent"] || "Current browser",
    browser: req?.headers?.["user-agent"] || "Current browser",
    location: "Location unavailable",
    lastActiveAt: new Date().toISOString(),
    current: true,
  };
}

async function listActiveSessions({ req }) {
  const sessions = [getCurrentSession(req)];
  const lines = sessions.length
    ? sessions.map((session, index) => {
        const currentText = session.current ? " (current session)" : "";
        return `${index + 1}. ${session.device || session.browser} - ${session.location || "Location unavailable"} - last active ${session.lastActiveAt}${currentText}`;
      })
    : [];

  return {
    message: lines.length ? `Here are your active sessions:\n${lines.join("\n")}` : "I could not find active sessions.",
    result: { sessions },
  };
}

function revokeSession() {
  return {
    message:
      "For account safety, open Security settings and revoke sessions from the secure sessions list. I will not disconnect a device from chat unless the exact session is selected in the secure UI.",
    uiAction: { type: "OPEN_SETTINGS_TAB", tab: "security" },
    result: null,
  };
}

export const assistantActions = {
  [actionNames.OUT_OF_SCOPE]: {
    name: actionNames.OUT_OF_SCOPE,
    actionType: "query",
    requiredFields: [],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: refuseOutOfScope,
  },
  [actionNames.CREATE_ROOM]: {
    name: actionNames.CREATE_ROOM,
    actionType: "mutation",
    requiredFields: ["room.name"],
    optionalFields: ["room.description", "room.date", "room.time", "room.eventDate", "room.eventTime", "room.privacy"],
    safeDefaultFields: ["room.description", "room.privacy", "room.date", "room.time", "room.eventDate", "room.eventTime"],
    requiresConfirmation: true,
    confirmationRequired: true,
    refresh: ["rooms"],
    permissionCheck: canCreateRoom,
    execute: createRoom,
  },
  [actionNames.CREATE_ROOM_AND_INVITE_FRIENDS]: {
    name: actionNames.CREATE_ROOM_AND_INVITE_FRIENDS,
    actionType: "mutation",
    requiredFields: ["room.name", "friends"],
    optionalFields: ["room.description", "room.date", "room.time", "room.eventDate", "room.eventTime", "room.privacy"],
    safeDefaultFields: ["room.description", "room.privacy", "room.date", "room.time", "room.eventDate", "room.eventTime"],
    requiresConfirmation: true,
    confirmationRequired: true,
    refresh: ["rooms", "invitations"],
    permissionCheck: canCreateRoom,
    execute: createRoomAndInviteFriends,
  },
  [actionNames.UPDATE_ROOM]: {
    name: actionNames.UPDATE_ROOM,
    actionType: "mutation",
    requiredFields: ["roomRef"],
    optionalFields: ["room.name", "room.description", "room.date", "room.time", "room.privacy"],
    requiresConfirmation: true,
    confirmationRequired: true,
    refresh: ["rooms"],
    permissionCheck: canOwnRoom,
    execute: updateRoom,
  },
  [actionNames.DELETE_ROOM]: {
    name: actionNames.DELETE_ROOM,
    actionType: "mutation",
    requiredFields: ["roomRef"],
    optionalFields: [],
    requiresConfirmation: true,
    confirmationRequired: true,
    refresh: ["rooms"],
    permissionCheck: canOwnRoom,
    execute: deleteRoom,
  },
  [actionNames.LIST_ROOMS]: {
    name: actionNames.LIST_ROOMS,
    actionType: "query",
    requiredFields: [],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: listRooms,
  },
  [actionNames.SHOW_ROOM_DETAILS]: {
    name: actionNames.SHOW_ROOM_DETAILS,
    actionType: "query",
    requiredFields: ["roomRef"],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: showRoomDetails,
  },
  [actionNames.INVITE_FRIENDS]: {
    name: actionNames.INVITE_FRIENDS,
    actionType: "mutation",
    requiredFields: ["roomRef", "friends"],
    optionalFields: [],
    requiresConfirmation: true,
    confirmationRequired: true,
    refresh: ["rooms", "invitations"],
    permissionCheck: canManageRoom,
    execute: inviteFriends,
  },
  [actionNames.SEARCH_FRIENDS]: {
    name: actionNames.SEARCH_FRIENDS,
    actionType: "query",
    requiredFields: ["query"],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: searchFriends,
  },
  [actionNames.LIST_FRIENDS]: {
    name: actionNames.LIST_FRIENDS,
    actionType: "query",
    requiredFields: [],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: listFriends,
  },
  [actionNames.SEND_FRIEND_REQUEST]: {
    name: actionNames.SEND_FRIEND_REQUEST,
    actionType: "mutation",
    requiredFields: ["friend"],
    optionalFields: [],
    requiresConfirmation: true,
    permissionCheck: allowAuthenticated,
    execute: sendFriendRequest,
  },
  [actionNames.ACCEPT_FRIEND_REQUEST]: {
    name: actionNames.ACCEPT_FRIEND_REQUEST,
    actionType: "mutation",
    requiredFields: ["friendRequest"],
    optionalFields: [],
    requiresConfirmation: true,
    permissionCheck: allowAuthenticated,
    execute: (context) => updateFriendRequest({ ...context, status: "accepted" }),
  },
  [actionNames.REJECT_FRIEND_REQUEST]: {
    name: actionNames.REJECT_FRIEND_REQUEST,
    actionType: "mutation",
    requiredFields: ["friendRequest"],
    optionalFields: [],
    requiresConfirmation: true,
    permissionCheck: allowAuthenticated,
    execute: (context) => updateFriendRequest({ ...context, status: "rejected" }),
  },
  [actionNames.SHOW_PHOTOS]: {
    name: actionNames.SHOW_PHOTOS,
    actionType: "query",
    requiredFields: ["roomRef"],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: showPhotos,
  },
  [actionNames.DELETE_MY_PHOTO]: {
    name: actionNames.DELETE_MY_PHOTO,
    actionType: "mutation",
    requiredFields: ["roomRef", "photoRef"],
    optionalFields: [],
    requiresConfirmation: true,
    permissionCheck: allowAuthenticated,
    execute: deleteMyPhoto,
  },
  [actionNames.DOWNLOAD_ROOM_PHOTOS]: {
    name: actionNames.DOWNLOAD_ROOM_PHOTOS,
    actionType: "query",
    requiredFields: ["roomRef"],
    optionalFields: ["photoRefs"],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: downloadRoomPhotos,
  },
  [actionNames.COMMENT_ON_PHOTO]: {
    name: actionNames.COMMENT_ON_PHOTO,
    actionType: "mutation",
    requiredFields: ["roomRef", "message"],
    optionalFields: ["photoRef"],
    requiresConfirmation: true,
    permissionCheck: allowAuthenticated,
    execute: commentOnPhoto,
  },
  [actionNames.SEARCH_PHOTOGRAPHERS]: {
    name: actionNames.SEARCH_PHOTOGRAPHERS,
    actionType: "query",
    requiredFields: [],
    optionalFields: ["query.location", "query.eventType", "query.budget"],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: searchPhotographers,
  },
  [actionNames.SUGGEST_PHOTOGRAPHERS]: {
    name: actionNames.SUGGEST_PHOTOGRAPHERS,
    actionType: "query",
    requiredFields: [],
    optionalFields: ["query.location", "query.eventType", "query.budget"],
    requiresConfirmation: false,
    confirmationRequired: false,
    permissionCheck: allowAuthenticated,
    execute: suggestPhotographers,
  },
  [actionNames.SHOW_PHOTOGRAPHER_PROFILE]: {
    name: actionNames.SHOW_PHOTOGRAPHER_PROFILE,
    actionType: "query",
    requiredFields: ["photographer"],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: showPhotographerProfile,
  },
  [actionNames.SAVE_PHOTOGRAPHER]: {
    name: actionNames.SAVE_PHOTOGRAPHER,
    actionType: "mutation",
    requiredFields: ["photographer"],
    optionalFields: [],
    requiresConfirmation: true,
    confirmationRequired: true,
    refresh: ["photographers"],
    permissionCheck: allowAuthenticated,
    execute: (context) => savePhotographer({ ...context, action: "saved" }),
  },
  [actionNames.SKIP_PHOTOGRAPHER]: {
    name: actionNames.SKIP_PHOTOGRAPHER,
    actionType: "mutation",
    requiredFields: ["photographer"],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: (context) => savePhotographer({ ...context, action: "skipped" }),
  },
  [actionNames.SEND_BOOKING_REQUEST]: {
    name: actionNames.SEND_BOOKING_REQUEST,
    actionType: "mutation",
    requiredFields: ["photographer", "booking.eventType"],
    optionalFields: ["booking.eventDate", "booking.location", "booking.message"],
    requiresConfirmation: true,
    confirmationRequired: true,
    refresh: ["bookings", "photographers"],
    permissionCheck: allowAuthenticated,
    execute: sendBookingRequest,
  },
  [actionNames.LIST_BOOKING_REQUESTS]: {
    name: actionNames.LIST_BOOKING_REQUESTS,
    actionType: "query",
    requiredFields: [],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: listBookings,
  },
  [actionNames.UPDATE_BOOKING_REQUEST]: {
    name: actionNames.UPDATE_BOOKING_REQUEST,
    actionType: "mutation",
    requiredFields: ["bookingRequest", "status"],
    optionalFields: [],
    requiresConfirmation: true,
    permissionCheck: allowAuthenticated,
    execute: updateBookingRequest,
  },
  [actionNames.SHOW_DASHBOARD]: {
    name: actionNames.SHOW_DASHBOARD,
    actionType: "query",
    requiredFields: [],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: showDashboard,
  },
  [actionNames.OPEN_SECURITY_SETTINGS]: {
    name: actionNames.OPEN_SECURITY_SETTINGS,
    actionType: "ui",
    requiredFields: [],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: openSecuritySettings,
  },
  [actionNames.OPEN_CHANGE_PASSWORD_MODAL]: {
    name: actionNames.OPEN_CHANGE_PASSWORD_MODAL,
    actionType: "ui",
    requiredFields: [],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: openChangePasswordModal,
  },
  [actionNames.OPEN_ENABLE_2FA_MODAL]: {
    name: actionNames.OPEN_ENABLE_2FA_MODAL,
    actionType: "ui",
    requiredFields: [],
    optionalFields: [],
    requiresConfirmation: true,
    confirmationRequired: true,
    permissionCheck: allowAuthenticated,
    execute: openEnableTwoFactorModal,
  },
  [actionNames.OPEN_DISABLE_2FA_MODAL]: {
    name: actionNames.OPEN_DISABLE_2FA_MODAL,
    actionType: "ui",
    requiredFields: [],
    optionalFields: [],
    requiresConfirmation: true,
    confirmationRequired: true,
    permissionCheck: allowAuthenticated,
    execute: openDisableTwoFactorModal,
  },
  [actionNames.LIST_ACTIVE_SESSIONS]: {
    name: actionNames.LIST_ACTIVE_SESSIONS,
    actionType: "query",
    requiredFields: [],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: listActiveSessions,
  },
  [actionNames.REVOKE_SESSION]: {
    name: actionNames.REVOKE_SESSION,
    actionType: "mutation",
    requiredFields: ["sessionRef"],
    optionalFields: [],
    requiresConfirmation: true,
    confirmationRequired: true,
    permissionCheck: allowAuthenticated,
    execute: revokeSession,
  },
  [actionNames.SHOW_NOTIFICATIONS]: {
    name: actionNames.SHOW_NOTIFICATIONS,
    actionType: "query",
    requiredFields: [],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: showNotifications,
  },
  [actionNames.SHOW_CURRENT_PLAN]: {
    name: actionNames.SHOW_CURRENT_PLAN,
    actionType: "query",
    requiredFields: [],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: showCurrentPlan,
  },
  [actionNames.EXPLAIN_PREMIUM_FEATURES]: {
    name: actionNames.EXPLAIN_PREMIUM_FEATURES,
    actionType: "query",
    requiredFields: [],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: explainPremiumFeatures,
  },
  [actionNames.GUIDE_USER]: {
    name: actionNames.GUIDE_USER,
    actionType: "query",
    requiredFields: [],
    optionalFields: ["topic"],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: guideUser,
  },
  [actionNames.CLEAR_CONVERSATION]: {
    name: actionNames.CLEAR_CONVERSATION,
    actionType: "mutation",
    requiredFields: [],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: clearConversation,
  },
  [actionNames.EXPLAIN_CAPABILITIES]: {
    name: actionNames.EXPLAIN_CAPABILITIES,
    actionType: "query",
    requiredFields: [],
    optionalFields: [],
    requiresConfirmation: false,
    permissionCheck: allowAuthenticated,
    execute: explainCapabilities,
  },
};

Object.values(assistantActions).forEach((action) => {
  action.safeDefaultFields = action.safeDefaultFields || [];
  action.confirmationRequired = action.confirmationRequired ?? action.requiresConfirmation;
});
