import { Router } from "express";
import { askAssistant } from "../controllers/assistantController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { assistantLimiter } from "../middleware/rateLimitMiddleware.js";

const router = Router();

router.use(requireAuth);
router.post("/chat", assistantLimiter, askAssistant);

export { router as assistantRoutes };
