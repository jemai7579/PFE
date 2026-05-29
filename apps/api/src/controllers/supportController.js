import { SupportRequest } from "../models/SupportRequest.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/appError.js";

const categories = ["technical", "billing", "photographer", "room", "ai", "other"];

function serializeSupportRequest(request) {
  return {
    id: request._id,
    category: request.category,
    subject: request.subject,
    message: request.message,
    pageContext: request.pageContext,
    status: request.status,
    priority: request.priority,
    adminNote: request.adminNote,
    resolvedAt: request.resolvedAt,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
    user: request.user
      ? {
          id: request.user._id,
          name: request.user.name,
          email: request.user.email,
        }
      : null,
  };
}

export const createSupportRequest = asyncHandler(async (req, res) => {
  const { category = "other", subject, message, pageContext = "" } = req.body;

  if (!subject?.trim() || !message?.trim()) {
    throw new AppError("Subject and message are required.");
  }

  if (!categories.includes(category)) {
    throw new AppError("Choose a valid support category.");
  }

  const request = await SupportRequest.create({
    user: req.user._id,
    category,
    subject: subject.trim(),
    message: message.trim(),
    pageContext: String(pageContext || "").trim(),
  });

  await request.populate("user", "name email");

  res.status(201).json({
    message: "Support request submitted.",
    request: serializeSupportRequest(request),
  });
});

export const listMySupportRequests = asyncHandler(async (req, res) => {
  const requests = await SupportRequest.find({ user: req.user._id })
    .populate("user", "name email")
    .sort({ updatedAt: -1 });

  res.json({
    requests: requests.map(serializeSupportRequest),
  });
});
