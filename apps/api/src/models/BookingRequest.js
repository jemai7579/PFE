import mongoose from "mongoose";

const bookingRequestSchema = new mongoose.Schema(
  {
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    photographer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    eventType: {
      type: String,
      required: true,
      trim: true,
    },
    eventDate: Date,
    location: {
      type: String,
      trim: true,
      default: "",
    },
    message: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: ["pending", "accepted", "rejected", "completed"],
      default: "pending",
    },
  },
  {
    timestamps: true,
  },
);

bookingRequestSchema.index({ client: 1, createdAt: -1 });
bookingRequestSchema.index({ photographer: 1, createdAt: -1 });

export const BookingRequest = mongoose.model("BookingRequest", bookingRequestSchema);
