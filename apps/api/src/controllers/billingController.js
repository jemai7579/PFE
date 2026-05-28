import { AccountTypeRequest } from "../models/AccountTypeRequest.js";
import { User } from "../models/User.js";
import { getPlanFeatures, resolveAccountType } from "../services/subscriptionService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/appError.js";

function serializeRequest(request) {
  if (!request) {
    return null;
  }

  return {
    id: request._id,
    requestedType: request.requestedType,
    currentType: request.currentType,
    status: request.status,
    reason: request.reason || "",
    adminNote: request.adminNote || "",
    createdAt: request.createdAt,
    reviewedAt: request.reviewedAt,
    user: request.user?.name
      ? { id: request.user._id, name: request.user.name, email: request.user.email }
      : undefined,
    reviewedBy: request.reviewedBy?.name
      ? { id: request.reviewedBy._id, name: request.reviewedBy.name }
      : undefined,
  };
}

async function getLatestRequest(userId) {
  return AccountTypeRequest.findOne({ user: userId }).sort({ createdAt: -1 });
}

export const getAccountTypeSummary = asyncHandler(async (req, res) => {
  const features = getPlanFeatures(req.user);
  const request = await getLatestRequest(req.user._id);

  res.json({
    account: {
      accountType: features.accountType,
      status: req.user.subscriptionStatus,
      features,
      request: serializeRequest(request),
    },
  });
});

export const getMyAccountTypeRequest = asyncHandler(async (req, res) => {
  const request = await getLatestRequest(req.user._id);
  res.json({ request: serializeRequest(request) });
});

export const requestAccountTypeChange = asyncHandler(async (req, res) => {
  const requestedType = String(req.body.requestedType || req.body.accountType || "").toLowerCase();
  const currentType = getPlanFeatures(req.user).accountType;
  const availableRequests = {
    standard: ["premium", "photographer"],
    premium: ["photographer"],
    photographer: [],
  };

  if (!["premium", "photographer"].includes(requestedType)) {
    throw new AppError("Choose Premium User or Photographer for an access request.");
  }

  if (!availableRequests[currentType].includes(requestedType)) {
    throw new AppError("This account type request is not available for your current access.", 409);
  }

  if (await AccountTypeRequest.exists({ user: req.user._id, status: "pending" })) {
    throw new AppError("Your request is already pending admin approval.", 409);
  }

  let request;
  try {
    request = await AccountTypeRequest.create({
      user: req.user._id,
      currentType,
      requestedType,
      reason: String(req.body.reason || "").trim(),
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("Your request is already pending admin approval.", 409);
    }
    throw error;
  }

  res.status(201).json({
    message: "Your request is pending admin approval.",
    request: serializeRequest(request),
  });
});

// Legacy selection endpoints remain explicit refusals so older clients cannot grant access.
export const selectAccountType = asyncHandler(async () => {
  throw new AppError("Account type changes require admin approval. Submit an access request instead.", 403);
});

export const listAccountTypeRequests = asyncHandler(async (req, res) => {
  const status = String(req.query.status || "pending").toLowerCase();
  const query = ["pending", "approved", "rejected"].includes(status) ? { status } : {};
  const requests = await AccountTypeRequest.find(query)
    .populate("user", "name email accountType subscriptionPlan")
    .populate("reviewedBy", "name")
    .sort({ createdAt: -1 });

  res.json({ requests: requests.map(serializeRequest) });
});

export const approveAccountTypeRequest = asyncHandler(async (req, res) => {
  const request = await AccountTypeRequest.findOne({ _id: req.params.id, status: "pending" }).populate(
    "user",
    "name email accountType subscriptionPlan subscriptionStatus",
  );

  if (!request) {
    throw new AppError("Pending account type request not found.", 404);
  }

  const nextAccount = resolveAccountType(request.requestedType);
  const user = await User.findById(request.user._id);
  user.accountType = nextAccount.accountType;
  user.subscriptionPlan = nextAccount.subscriptionPlan;
  user.subscriptionStatus = nextAccount.subscriptionStatus;
  user.trialEndsAt = nextAccount.trialEndsAt;
  await user.save();

  request.status = "approved";
  request.adminNote = String(req.body.adminNote || "").trim();
  request.reviewedAt = new Date();
  request.reviewedBy = req.user._id;
  await request.save();
  await request.populate([{ path: "user", select: "name email" }, { path: "reviewedBy", select: "name" }]);

  res.json({
    message: "Account type request approved.",
    request: serializeRequest(request),
  });
});

export const rejectAccountTypeRequest = asyncHandler(async (req, res) => {
  const request = await AccountTypeRequest.findOne({ _id: req.params.id, status: "pending" }).populate(
    "user",
    "name email",
  );

  if (!request) {
    throw new AppError("Pending account type request not found.", 404);
  }

  request.status = "rejected";
  request.adminNote = String(req.body.adminNote || "").trim();
  request.reviewedAt = new Date();
  request.reviewedBy = req.user._id;
  await request.save();
  await request.populate("reviewedBy", "name");

  res.json({
    message: "Account type request rejected.",
    request: serializeRequest(request),
  });
});

export const getBillingSummary = getAccountTypeSummary;
export const selectPlan = selectAccountType;
