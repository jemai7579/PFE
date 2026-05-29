import { handleAssistantMessage } from "../assistant/assistant.service.js";
import { AccountTypeRequest } from "../models/AccountTypeRequest.js";
import { AiUsageLog } from "../models/AiUsageLog.js";
import { PlatformSettings } from "../models/PlatformSettings.js";
import { getPlanFeatures } from "../services/subscriptionService.js";
import { AppError } from "../utils/appError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

function getMonthStart() {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  return monthStart;
}

function getAssistantLimits(settings, accountType) {
  const suffix = accountType === "photographer" ? "Photographer" : accountType === "premium" ? "Premium" : "Standard";

  return {
    messageLimit: Number(settings?.[`assistantMonthlyMessageLimit${suffix}`] || 0),
    tokenLimit: Number(settings?.[`assistantMonthlyTokenLimit${suffix}`] || 0),
  };
}

async function getMonthlyUsage(userId) {
  const [usage] = await AiUsageLog.aggregate([
    { $match: { user: userId, createdAt: { $gte: getMonthStart() } } },
    {
      $group: {
        _id: "$user",
        messages: { $sum: "$messageCount" },
        tokens: { $sum: "$estimatedTokens" },
      },
    },
  ]);

  return {
    messages: usage?.messages || 0,
    tokens: usage?.tokens || 0,
  };
}

async function buildAssistantAccessError(user) {
  const request = await AccountTypeRequest.findOne({ user: user._id }).sort({ createdAt: -1 });

  if (request?.status === "pending") {
    return "Your account is waiting for admin approval before you can use this feature.";
  }

  if (request?.status === "rejected") {
    return "Your Premium or Photographer access request was rejected. You can submit a new request from Account Type.";
  }

  return "PixRoom+ Assistant access is included with approved Premium User and Photographer account types.";
}

export const askAssistant = asyncHandler(async (req, res) => {
  const settings = await PlatformSettings.findOne();
  if (settings && !settings.assistantEnabled) {
    throw new AppError("PixRoom+ Assistant is temporarily disabled by the platform administrator.", 403);
  }

  const features = getPlanFeatures(req.user);
  if (!features.canUseAssistant) {
    throw new AppError(await buildAssistantAccessError(req.user), 403);
  }

  const estimatedInputTokens = Math.ceil(String(req.body.message || "").length / 4);
  const { messageLimit, tokenLimit } = getAssistantLimits(settings, features.accountType);
  const monthlyUsage = await getMonthlyUsage(req.user._id);

  if ((messageLimit && monthlyUsage.messages >= messageLimit) || (tokenLimit && monthlyUsage.tokens + estimatedInputTokens > tokenLimit)) {
    throw new AppError("You have reached your AI usage limit for this month.", 429);
  }

  let response;
  try {
    response = await handleAssistantMessage({
      body: req.body,
      req,
      user: req.user,
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    console.error("Assistant provider error", {
      name: error.name,
      status: error.status,
      code: error.code,
    });
    throw new AppError("The AI assistant is currently unavailable. Please try again later.", 503);
  }

  await AiUsageLog.create({
    user: req.user._id,
    messageCount: 1,
    estimatedTokens: estimatedInputTokens + Math.ceil(String(response.reply || response.message || "").length / 4),
    context: String(req.body.currentPage || "").slice(0, 300),
  });

  res.json(response);
});
