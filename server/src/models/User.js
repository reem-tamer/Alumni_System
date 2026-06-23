import mongoose from "mongoose";

const { Schema } = mongoose;

const achievementSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    date: { type: String, trim: true },
  },
  { _id: false }
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ["alumni", "admin", "company"],
      required: true,
      index: true,
    },
    isApproved: {
      type: Boolean,
      default: function defaultApproval() {
        return this.role !== "company";
      },
      index: true,
    },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: function defaultApprovalStatus() {
        return this.role === "company" ? "pending" : "approved";
      },
      index: true,
    },
    faculty: { type: String, trim: true },
    graduationYear: { type: Number },
    gpa: { type: Number, min: 0, max: 4 },
    major: { type: String, trim: true },
    companyName: { type: String, trim: true },
    company: { type: String, trim: true },
    jobTitle: { type: String, trim: true },
    bio: { type: String, trim: true, maxlength: 1000 },
    phone: { type: String, trim: true },
    linkedin: { type: String, trim: true },
    website: { type: String, trim: true },
    location: { type: String, trim: true },
    skills: { type: [String], default: [] },
    achievements: { type: [achievementSchema], default: [] },
    avatar: { type: String, default: null },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ role: 1, isApproved: 1 });
userSchema.index({ role: 1, approvalStatus: 1 });
userSchema.index({ faculty: 1, graduationYear: -1 });

const User = mongoose.model("User", userSchema);

export default User;
