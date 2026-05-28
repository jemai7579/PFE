import { Router } from "express";
import multer from "multer";
import path from "node:path";
import crypto from "node:crypto";
import { env } from "../config/env.js";
import { AppError } from "../utils/appError.js";
import {
  acceptRoomInvitation,
  addComment,
  createRoom,
  downloadPhoto,
  downloadRoomPhotos,
  getPhotoContent,
  getDashboard,
  getMyRoomInvitations,
  getRoomInvitations,
  getRoom,
  inviteFriendToRoom,
  invitePhotographerToRoom,
  joinRoomByCode,
  listRooms,
  rejectRoomInvitation,
  requireRoomAccess,
  uploadPhoto,
} from "../controllers/roomController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const storage = multer.diskStorage({
  destination: env.uploadDir,
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const allowedImageExtensions = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();

    if (!allowedImageTypes.has(file.mimetype) || !allowedImageExtensions.has(ext)) {
      cb(new AppError("Please upload an image file.", 400));
      return;
    }

    cb(null, true);
  },
});
const router = Router();

router.use(requireAuth);
router.get("/dashboard", getDashboard);
router.get("/", listRooms);
router.post("/", createRoom);
router.post("/join", joinRoomByCode);
router.get("/invitations/mine", getMyRoomInvitations);
router.post("/invitations/:invitationId/accept", acceptRoomInvitation);
router.post("/invitations/:invitationId/reject", rejectRoomInvitation);
router.get("/photos/:photoId/content", getPhotoContent);
router.get("/photos/:photoId/download", downloadPhoto);
router.post("/:roomId/invitations", inviteFriendToRoom);
router.post("/:roomId/invite-photographer", invitePhotographerToRoom);
router.get("/:roomId/invitations", getRoomInvitations);
router.get("/:roomId/download", downloadRoomPhotos);
router.get("/:roomId", getRoom);
router.post("/:roomId/uploads", requireRoomAccess, upload.single("photo"), uploadPhoto);
router.post("/:roomId/comments", addComment);

export { router as roomRoutes };
