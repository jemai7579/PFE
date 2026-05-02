import { Router } from "express";
import {
  changePassword,
  disableTwoFactor,
  listSessions,
  revokeSession,
  setupTwoFactor,
  verifyTwoFactor,
} from "../controllers/securityController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

router.use(requireAuth);

router.post("/change-password", changePassword);
router.post("/2fa/setup", setupTwoFactor);
router.post("/2fa/verify", verifyTwoFactor);
router.post("/2fa/disable", disableTwoFactor);
router.get("/sessions", listSessions);
router.delete("/sessions/:sessionId", revokeSession);

export { router as securityRoutes };
