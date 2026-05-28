import { Router } from "express";
import {
  getAccountTypeSummary,
  getMyAccountTypeRequest,
  requestAccountTypeChange,
  selectAccountType,
} from "../controllers/billingController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

router.use(requireAuth);
router.get("/summary", getAccountTypeSummary);
router.get("/my-request", getMyAccountTypeRequest);
router.post("/request", requestAccountTypeChange);
router.post("/select", selectAccountType);

export { router as accountTypeRoutes };
