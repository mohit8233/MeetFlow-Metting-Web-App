
import "dotenv/config";
import mongoose from "mongoose";
import cloudinary from "../config/cloudinary.js";
import { verifyEmailConnection } from "../services/emailService.js";

let hasError = false;

// MongoDB Test
try {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("✓ MongoDB: Connection successful");
  await mongoose.disconnect();
} catch (error) {
  hasError = true;
  console.log("✗ MongoDB:", error.message);
}

// Cloudinary Test
try {
  await cloudinary.api.ping();
  console.log("✓ Cloudinary: Connection successful");
} catch (error) {
  hasError = true;
  console.log("✗ Cloudinary:", error.message);
}

// Gmail SMTP Test
try {
  await verifyEmailConnection();
  console.log("✓ Gmail SMTP: Connection successful");
} catch (error) {
  hasError = true;
  console.log("✗ Gmail SMTP:", error.message);
}

console.log("\n===== CONNECTION TEST SUMMARY =====");

if (hasError) {
  console.log("Some connections failed. Check the errors above.");
  process.exitCode = 1;
} else {
  console.log("All connections are working successfully!");
}
