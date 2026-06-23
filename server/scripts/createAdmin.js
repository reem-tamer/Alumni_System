import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

dotenv.config({ path: join(dirname(fileURLToPath(import.meta.url)), "../.env") });

const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true, lowercase: true },
  passwordHash: String,
  role: String,
  isApproved: Boolean,
});

const User = mongoose.models.User || mongoose.model("User", userSchema);

const ADMIN_EMAIL = "admin@eui.edu.eg";
const ADMIN_PASSWORD = "admin123";
const ADMIN_NAME = "Admin";

async function main() {
  await mongoose.connect(process.env.DB_URI, { dbName: process.env.DB_NAME });
  console.log("Connected to MongoDB");

  const existing = await User.findOne({ email: ADMIN_EMAIL });
  if (existing) {
    console.log(`Admin already exists: ${ADMIN_EMAIL}`);
    process.exit(0);
  }

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
  await User.create({ name: ADMIN_NAME, email: ADMIN_EMAIL, passwordHash, role: "admin", isApproved: true });
  console.log(`Admin created — email: ${ADMIN_EMAIL}  password: ${ADMIN_PASSWORD}`);
  process.exit(0);
}

main().catch((err) => { console.error(err); process.exit(1); });
