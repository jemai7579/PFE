import { Router } from "express";
import {
  addAdminUserDays,
  approveAdminSubscriptionRequest,
  blockAdminUser,
  deleteAdminBookingRequest,
  deleteAdminRoom,
  deleteAdminUpload,
  deleteAdminUser,
  getAdminAiSummary,
  getAdminMe,
  getAdminBookingRequest,
  getAdminOverview,
  getAdminPhotographer,
  getAdminRoom,
  getAdminSettings,
  getAdminSupportRequest,
  getAdminUser,
  listAdminAiUsage,
  listAdminAuditLogs,
  listAdminBookingRequests,
  listAdminPhotographers,
  listAdminRooms,
  listAdminSubscriptionRequests,
  listAdminSupportRequests,
  listAdminUploads,
  listAdminUsers,
  loginAdmin,
  rejectAdminSubscriptionRequest,
  unblockAdminUser,
  updateAdminAiSettings,
  updateAdminBookingRequestStatus,
  updateAdminPhotographer,
  updateAdminRoom,
  updateAdminSettings,
  updateAdminSupportRequest,
  updateAdminUser,
  updateAdminUserSubscription,
  verifyAdminPhotographer,
} from "../controllers/adminController.js";
import { requireAdmin, requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

router.post("/auth/login", loginAdmin);

router.use(requireAuth, requireAdmin);
router.get("/auth/me", getAdminMe);
router.get("/overview", getAdminOverview);
router.get("/stats", getAdminOverview);

router.get("/users", listAdminUsers);
router.get("/users/:userId", getAdminUser);
router.patch("/users/:userId", updateAdminUser);
router.patch("/users/:userId/block", blockAdminUser);
router.patch("/users/:userId/unblock", unblockAdminUser);
router.patch("/users/:userId/subscription", updateAdminUserSubscription);
router.patch("/users/:userId/plan", updateAdminUserSubscription);
router.post("/users/:userId/add-days", addAdminUserDays);
router.patch("/users/:userId/grant-days", addAdminUserDays);
router.delete("/users/:userId", deleteAdminUser);

router.get("/rooms", listAdminRooms);
router.get("/rooms/:roomId", getAdminRoom);
router.patch("/rooms/:roomId", updateAdminRoom);
router.delete("/rooms/:roomId", deleteAdminRoom);

router.get("/uploads", listAdminUploads);
router.delete("/uploads/:photoId", deleteAdminUpload);

router.get("/photographers", listAdminPhotographers);
router.get("/photographers/:userId", getAdminPhotographer);
router.patch("/photographers/:id", updateAdminPhotographer);
router.patch("/photographers/:userId/verify", verifyAdminPhotographer);
router.patch("/photographers/:userId/block", blockAdminUser);

router.get("/booking-requests", listAdminBookingRequests);
router.get("/booking-requests/:id", getAdminBookingRequest);
router.patch("/booking-requests/:id/status", updateAdminBookingRequestStatus);
router.delete("/booking-requests/:id", deleteAdminBookingRequest);
router.get("/bookings", listAdminBookingRequests);
router.get("/bookings/:id", getAdminBookingRequest);
router.patch("/bookings/:id/status", updateAdminBookingRequestStatus);
router.delete("/bookings/:id", deleteAdminBookingRequest);

router.get("/subscription-requests", listAdminSubscriptionRequests);
router.patch("/subscription-requests/:id/approve", approveAdminSubscriptionRequest);
router.patch("/subscription-requests/:id/reject", rejectAdminSubscriptionRequest);
router.get("/account-type-requests", listAdminSubscriptionRequests);
router.patch("/account-type-requests/:id/approve", approveAdminSubscriptionRequest);
router.patch("/account-type-requests/:id/reject", rejectAdminSubscriptionRequest);
router.get("/subscriptions", listAdminSubscriptionRequests);
router.patch("/subscriptions/:id/approve", approveAdminSubscriptionRequest);
router.patch("/subscriptions/:id/reject", rejectAdminSubscriptionRequest);

router.get("/support-requests", listAdminSupportRequests);
router.get("/support-requests/:id", getAdminSupportRequest);
router.patch("/support-requests/:id", updateAdminSupportRequest);
router.get("/support-tickets", listAdminSupportRequests);
router.get("/support-tickets/:id", getAdminSupportRequest);
router.patch("/support-tickets/:id/status", updateAdminSupportRequest);

router.get("/ai/summary", getAdminAiSummary);
router.get("/ai/usage", listAdminAiUsage);
router.get("/ai/settings", getAdminAiSummary);
router.patch("/ai/settings", updateAdminAiSettings);
router.get("/ai/logs", listAdminAiUsage);

router.get("/settings", getAdminSettings);
router.patch("/settings", updateAdminSettings);

router.get("/audit-logs", listAdminAuditLogs);

export { router as adminRoutes };
