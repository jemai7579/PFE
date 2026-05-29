import mongoose from "mongoose";

const aiUsageLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    messageCount: {
      type: Number,
      min: 0,
      default: 1,
    },
    estimatedTokens: {
      type: Number,
      min: 0,
      default: 0,
    },
    endpoint: {
      type: String,
      trim: true,
      default: "/api/assistant/chat",
    },
    context: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },
  },
  { timestamps: true },
);

aiUsageLogSchema.index({ createdAt: -1 });

export const AiUsageLog = mongoose.model("AiUsageLog", aiUsageLogSchema);
