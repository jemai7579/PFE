import { Router } from "express";
import { assistantRoutes } from "./assistantRoutes.js";
import { adminRoutes } from "./adminRoutes.js";
import { authRoutes } from "./authRoutes.js";
import { billingRoutes } from "./billingRoutes.js";
import { accountTypeRoutes } from "./accountTypeRoutes.js";
import { invitationRoutes } from "./invitationRoutes.js";
import { marketplaceRoutes } from "./marketplaceRoutes.js";
import { photographerRoutes } from "./photographerRoutes.js";
import { roomRoutes } from "./roomRoutes.js";
import { securityRoutes } from "./securityRoutes.js";
import { socialRoutes } from "./socialRoutes.js";
import { supportRoutes } from "./supportRoutes.js";
import { userRoutes } from "./userRoutes.js";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "PixRoom+ API",
    timestamp: new Date().toISOString(),
  });
});

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/social", socialRoutes);
router.use("/support", supportRoutes);
router.use("/rooms", roomRoutes);
router.use("/security", securityRoutes);
router.use("/photographer", photographerRoutes);
router.use("/invitations", invitationRoutes);
router.use("/billing", billingRoutes);
router.use("/account-type", accountTypeRoutes);
router.use("/marketplace", marketplaceRoutes);
router.use("/assistant", assistantRoutes);
router.use("/admin", adminRoutes);

export { router };
