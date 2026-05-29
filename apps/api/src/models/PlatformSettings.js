import mongoose from "mongoose";

const platformSettingsSchema = new mongoose.Schema(
  {
    platformName: {
      type: String,
      trim: true,
      default: "PixRoom+",
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    registrationEnabled: {
      type: Boolean,
      default: true,
    },
    assistantEnabled: {
      type: Boolean,
      default: true,
    },
    standardRoomLimit: {
      type: Number,
      min: 0,
      default: 8,
    },
    premiumPrivateRoomsEnabled: {
      type: Boolean,
      default: true,
    },
    photographerMarketplaceEnabled: {
      type: Boolean,
      default: true,
    },
    maxUploadSizeMb: {
      type: Number,
      min: 1,
      max: 100,
      default: 10,
    },
    supportEmail: {
      type: String,
      trim: true,
      default: "",
    },
    contactText: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    assistantMonthlyMessageLimitStandard: {
      type: Number,
      min: 0,
      default: 0,
    },
    assistantMonthlyMessageLimitPremium: {
      type: Number,
      min: 0,
      default: 300,
    },
    assistantMonthlyMessageLimitPhotographer: {
      type: Number,
      min: 0,
      default: 500,
    },
    assistantMonthlyTokenLimitStandard: {
      type: Number,
      min: 0,
      default: 0,
    },
    assistantMonthlyTokenLimitPremium: {
      type: Number,
      min: 0,
      default: 250000,
    },
    assistantMonthlyTokenLimitPhotographer: {
      type: Number,
      min: 0,
      default: 250000,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);

export const PlatformSettings = mongoose.model("PlatformSettings", platformSettingsSchema);
