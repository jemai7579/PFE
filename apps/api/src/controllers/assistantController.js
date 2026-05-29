import { handleAssistantMessage } from "../assistant/assistant.service.js";
import { AiUsageLog } from "../models/AiUsageLog.js";
import { PlatformSettings } from "../models/PlatformSettings.js";
import { AppError } from "../utils/appError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const askAssistant = asyncHandler(async (req, res) => {
  const settings = await PlatformSettings.findOne();
  if (settings && !settings.assistantEnabled) {
    throw new AppError("PixRoom+ Assistant is temporarily disabled by the platform administrator.", 403);
  }

  const response = await handleAssistantMessage({
    body: req.body,
    req,
    user: req.user,
  });

  await AiUsageLog.create({
    user: req.user._id,
    messageCount: 1,
    estimatedTokens: Math.ceil(String(req.body.message || "").length / 4),
    context: String(req.body.currentPage || "").slice(0, 300),
  });

  res.json(response);
});
