import { Router } from "express";
import {
  approveAccountTypeRequest,
  listAccountTypeRequests,
  rejectAccountTypeRequest,
} from "../controllers/billingController.js";
import { requireAdmin, requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

router.use(requireAuth, requireAdmin);
router.get("/account-type-requests", listAccountTypeRequests);
router.patch("/account-type-requests/:id/approve", approveAccountTypeRequest);
router.patch("/account-type-requests/:id/reject", rejectAccountTypeRequest);

export { router as adminRoutes };
