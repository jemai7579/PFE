import { Router } from "express";
import { createSupportRequest, listMySupportRequests } from "../controllers/supportController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

router.use(requireAuth);
router.post("/", createSupportRequest);
router.get("/my-requests", listMySupportRequests);

export { router as supportRoutes };
