import bcrypt from "bcryptjs";
import { connectDatabase } from "../config/db.js";
import { User } from "../models/User.js";

const name = process.env.ADMIN_NAME || "PixRoom Admin";
const email = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || "";

if (!email || !password) {
  console.error("ADMIN_EMAIL and ADMIN_PASSWORD are required.");
  process.exit(1);
}

if (!/^(?=.*[A-Za-z])(?=.*\d).{8,128}$/.test(password)) {
  console.error("ADMIN_PASSWORD must be 8-128 characters and include a letter and a number.");
  process.exit(1);
}

await connectDatabase();

const existingUser = await User.findOne({ email });

if (existingUser) {
  existingUser.role = "admin";
  existingUser.isBlocked = false;
  existingUser.isDeleted = false;
  existingUser.deletedAt = null;
  existingUser.blockedAt = null;
  existingUser.blockedReason = "";
  existingUser.accountType = existingUser.accountType || "standard";
  existingUser.subscriptionPlan = existingUser.subscriptionPlan || "standard";
  existingUser.subscriptionStatus = existingUser.subscriptionStatus || "active";
  await existingUser.save();
  console.log(`Admin role ensured for ${email}.`);
  process.exit(0);
}

const passwordHash = await bcrypt.hash(password, 10);
await User.create({
  name,
  email,
  passwordHash,
  role: "admin",
  accountType: "standard",
  subscriptionPlan: "standard",
  subscriptionStatus: "active",
});

console.log(`Admin account created for ${email}.`);
process.exit(0);
