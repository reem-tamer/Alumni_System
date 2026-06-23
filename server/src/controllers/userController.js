import mongoose from "mongoose";
import Job from "../models/Job.js";
import JobApplication from "../models/JobApplication.js";
import EventRegistration from "../models/EventRegistration.js";
import User from "../models/User.js";
import cloudinary from "../config/cloudinary.js";

// Helpers

const errorResponse = (res, status, code, message) => {
  return res.status(status).json({
    success: false,
    error: {
      code,
      message,
    },
  });
};

const trimText = (value) => (typeof value === "string" ? value.trim() : "");

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const parseIntParam = (value, { defaultValue, min, max }) => {
  const n = Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(n)) return defaultValue;
  if (typeof min === "number" && n < min) return min;
  if (typeof max === "number" && n > max) return max;
  return n;
};

const parseFloatParam = (value, { defaultValue, min, max }) => {
  const n = Number.parseFloat(String(value ?? ""));
  if (!Number.isFinite(n)) return defaultValue;
  if (typeof min === "number" && n < min) return min;
  if (typeof max === "number" && n > max) return max;
  return n;
};

const escapeRegex = (value) => {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const requireUser = (req, res) => {
  if (!req.user) {
    errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    return null;
  }
  return req.user;
};

const toUserDTO = (user) => {
  const id = user?._id?.toString?.() || user?.id?.toString?.() || null;

  return {
    id,
    name: user?.name || null,
    email: user?.email || null,
    role: user?.role || null,
    isApproved: Boolean(user?.isApproved),
    approvalStatus: user?.approvalStatus || (user?.isApproved ? "approved" : "pending"),
    faculty: user?.faculty || null,
    graduationYear:
      typeof user?.graduationYear === "number" ? user.graduationYear : null,
    gpa: typeof user?.gpa === "number" ? user.gpa : null,
    major: user?.major || null,
    companyName: user?.companyName || null,
    company: user?.company || null,
    jobTitle: user?.jobTitle || null,
    bio: user?.bio || null,
    phone: user?.phone || null,
    linkedin: user?.linkedin || null,
    website: user?.website || null,
    location: user?.location || null,
    skills: Array.isArray(user?.skills) ? user.skills : [],
    achievements: Array.isArray(user?.achievements) ? user.achievements : [],
    avatar: user?.avatar ?? null,
    profileImage: user?.avatar ?? null,
    createdAt: user?.createdAt ?? null,
    updatedAt: user?.updatedAt ?? null,
  };
};

const toPublicUserDTO = (user) => {
  const full = toUserDTO(user);
  return {
    id: full.id,
    name: full.name,
    email: full.email,
    role: full.role,
    faculty: full.faculty,
    graduationYear: full.graduationYear,
    gpa: full.gpa,
    major: full.major,
    companyName: full.companyName,
    company: full.company,
    jobTitle: full.jobTitle,
    bio: full.bio,
    phone: full.phone,
    linkedin: full.linkedin,
    website: full.website,
    location: full.location,
    skills: full.skills,
    achievements: full.achievements,
    avatar: full.avatar,
    profileImage: full.profileImage,
  };
};

const toAlumniNetworkDTO = (user) => {
  return {
    id: user?._id?.toString?.() || user?.id?.toString?.() || null,
    name: user?.name || null,
  };
};

const uploadToCloudinary = (buffer, folder) =>
  new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder, resource_type: "image" }, (error, result) => {
        if (error) reject(error);
        else resolve(result);
      })
      .end(buffer);
  });

const extractPublicId = (url) => {
  if (!url || typeof url !== "string") return null;
  const parts = url.split("/");
  const uploadIndex = parts.indexOf("upload");
  if (uploadIndex === -1) return null;
  const pathAfterUpload = parts.slice(uploadIndex + 2).join("/");
  return pathAfterUpload.replace(/\.[^/.]+$/, "");
};

const normalizeStringArray = (value) => {
  if (!Array.isArray(value)) return null;

  const items = [];
  const seen = new Set();
  for (const raw of value) {
    const t = trimText(raw);
    if (!t) continue;
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(t);
  }

  return items;
};

const normalizeAchievements = (value) => {
  if (!Array.isArray(value)) return null;
  const out = [];
  for (const item of value) {
    const title = trimText(item?.title);
    const description = trimText(item?.description);
    const date = trimText(item?.date);

    if (!title && !description) continue;
    if (!title || !description) {
      return { error: "Each achievement must include title and description" };
    }

    const achievement = { title, description };
    if (date) achievement.date = date;

    out.push(achievement);
  }

  return out;
};

const getActor = (req) => {
  const user = req.user || null;

  return {
    id: user?._id?.toString?.() || user?.id?.toString?.() || null,
    role: trimText(user?.role).toLowerCase() || null,
  };
};

const toJobSummaryDTO = (job) => {
  return {
    id: job._id.toString(),
    title: job.title,
    company: job.company,
    type: job.type,
    location: job.location,
    deadline: job.deadline ?? null,
    status: job.status ?? null,
    postedByUserId: job.postedByUserId?.toString?.() || null,
    postedByName: job.postedByName || null,
    applications: typeof job.applications === "number" ? job.applications : 0,
    createdAt: job.createdAt ?? null,
    updatedAt: job.updatedAt ?? null,
  };
};

// Endpoints

export const getMyProfile = async (req, res) => {
  try {
    const user = requireUser(req, res);
    if (!user) return;

    return res.status(200).json({
      success: true,
      data: {
        user: toUserDTO(user),
      },
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to fetch profile"
    );
  }
};

export const updateMyProfile = async (req, res) => {
  try {
    const authedUser = requireUser(req, res);
    if (!authedUser) return;

    const userId = authedUser?._id?.toString?.() || authedUser?.id?.toString?.();
    if (!userId || !isValidObjectId(userId)) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid user id");
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const has = (key) => Object.hasOwn(body, key);

    const $set = {};
    const $unset = {};
    const unsetField = (field) => {
      $unset[field] = "";
    };

    const setText = (field, value, { maxLen, required } = {}) => {
      const t = trimText(value);
      if (!t) {
        if (required) {
          throw new Error(`${field} is required`);
        }
        return unsetField(field);
      }
      if (typeof maxLen === "number" && t.length > maxLen) {
        throw new Error(`${field} is too long`);
      }
      $set[field] = t;
    };

    const setNumber = (field, value, { kind, min, max } = {}) => {
      if (value === "" || value === null || value === undefined) {
        return unsetField(field);
      }

      const n = kind === "int" ? Number.parseInt(String(value), 10) : Number(value);
      if (!Number.isFinite(n)) {
        throw new Error(`${field} must be a number`);
      }
      if (typeof min === "number" && n < min) {
        throw new Error(`${field} must be >= ${min}`);
      }
      if (typeof max === "number" && n > max) {
        throw new Error(`${field} must be <= ${max}`);
      }
      $set[field] = n;
    };

    // Common fields
    if (has("name")) setText("name", body.name, { required: true });
    if (has("bio")) setText("bio", body.bio, { maxLen: 1000 });
    if (has("phone")) setText("phone", body.phone);
    if (has("linkedin")) setText("linkedin", body.linkedin);
    if (has("website")) setText("website", body.website);
    if (has("location")) setText("location", body.location);
    if (has("jobTitle")) setText("jobTitle", body.jobTitle);

    // Email update
    if (has("email")) {
      const emailVal = trimText(body.email).toLowerCase();
      if (!emailVal) {
        return errorResponse(res, 400, "VALIDATION_ERROR", "Email is required");
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(emailVal)) {
        return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid email format");
      }
      // Check uniqueness (exclude current user)
      const existing = await User.findOne({ email: emailVal, _id: { $ne: userId } }).lean();
      if (existing) {
        return errorResponse(res, 409, "CONFLICT", "Email is already in use by another account");
      }
      $set.email = emailVal;
    }

    const hasAvatar = has("avatar");
    const hasProfileImage = has("profileImage");
    if (hasAvatar || hasProfileImage) {
      const nextAvatar = hasAvatar ? body.avatar : body.profileImage;

      if (nextAvatar === null || nextAvatar === "") {
        unsetField("avatar");
      } else {
        setText("avatar", nextAvatar);
      }
    }

    if (has("skills")) {
      const skills = normalizeStringArray(body.skills);
      if (skills === null) {
        return errorResponse(res, 400, "VALIDATION_ERROR", "skills must be an array");
      }
      $set.skills = skills;
    }

    if (has("achievements")) {
      const normalized = normalizeAchievements(body.achievements);
      if (normalized && normalized.error) {
        return errorResponse(res, 400, "VALIDATION_ERROR", normalized.error);
      }
      if (normalized === null) {
        return errorResponse(
          res,
          400,
          "VALIDATION_ERROR",
          "achievements must be an array"
        );
      }
      $set.achievements = normalized;
    }

    // Role-specific fields
    const role = trimText(authedUser.role).toLowerCase();
    if (role === "alumni") {
      if (has("faculty")) setText("faculty", body.faculty);
      if (has("graduationYear")) {
        setNumber("graduationYear", body.graduationYear, { kind: "int", min: 1900, max: 2100 });
      }
      if (has("gpa")) setNumber("gpa", body.gpa, { kind: "float", min: 0, max: 4 });
      if (has("major")) setText("major", body.major);
      if (has("company")) setText("company", body.company);
      if (has("companyName")) setText("companyName", body.companyName);
    } else if (role === "company") {
      if (has("companyName"))
        setText("companyName", body.companyName, { required: true });
      if (has("company")) setText("company", body.company);
    }

    if (Object.keys($set).length === 0 && Object.keys($unset).length === 0) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        "No valid profile fields provided"
      );
    }

    const update = {};
    if (Object.keys($set).length > 0) update.$set = $set;
    if (Object.keys($unset).length > 0) update.$unset = $unset;

    let updated;
    try {
      updated = await User.findByIdAndUpdate(userId, update, {
        new: true,
        runValidators: true,
      }).lean();
    } catch (error) {
      const msg = String(error?.message || "");

      if (msg.includes("is too long") || msg.includes("is required")) {
        return errorResponse(res, 400, "VALIDATION_ERROR", error.message);
      }

      if (msg.includes("must be") || msg.includes(">=") || msg.includes("<=")) {
        return errorResponse(res, 400, "VALIDATION_ERROR", error.message);
      }

      if (error?.name === "ValidationError") {
        return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid profile data");
      }

      throw error;
    }

    if (!updated) {
      return errorResponse(res, 404, "NOT_FOUND", "User not found");
    }

    return res.status(200).json({
      success: true,
      data: {
        user: toUserDTO(updated),
      },
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to update profile"
    );
  }
};

export const uploadMyAvatar = async (req, res) => {
  try {
    const authedUser = requireUser(req, res);
    if (!authedUser) return;

    const userId = authedUser?._id?.toString?.() || authedUser?.id?.toString?.();
    if (!userId || !isValidObjectId(userId)) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid user id");
    }

    if (!req.file) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "image file is required");
    }

    const current = await User.findById(userId).select("avatar").lean();
    if (!current) {
      return errorResponse(res, 404, "NOT_FOUND", "User not found");
    }

    const result = await uploadToCloudinary(req.file.buffer, "alumni-system/avatars");
    const nextUrl = result?.secure_url;
    if (!nextUrl) {
      return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Avatar upload failed");
    }

    const updated = await User.findByIdAndUpdate(
      userId,
      { $set: { avatar: nextUrl } },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return errorResponse(res, 404, "NOT_FOUND", "User not found");
    }

    const prevUrl = current.avatar || null;
    if (prevUrl && prevUrl !== nextUrl) {
      const publicId = extractPublicId(prevUrl);
      if (publicId) {
        cloudinary.uploader.destroy(publicId).catch(() => {});
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        user: toUserDTO(updated),
      },
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to upload avatar"
    );
  }
};

export const getUserById = async (req, res) => {
  try {
    const authedUser = requireUser(req, res);
    if (!authedUser) return;

    const { userId } = req.params;
    if (!isValidObjectId(userId)) {
      return errorResponse(res, 400, "INVALID_USER_ID", "userId is invalid");
    }

    const user = await User.findById(userId).lean();
    if (!user) {
      return errorResponse(res, 404, "NOT_FOUND", "User not found");
    }

    const actor = getActor(req);
    const isSelf = actor.id && actor.id === user._id.toString();
    const isAdmin = actor.role === "admin";

    if (!isSelf && !isAdmin) {
      if (user.role === "company" && user.approvalStatus !== "approved") {
        return errorResponse(res, 404, "NOT_FOUND", "User not found");
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        user: isSelf || isAdmin ? toUserDTO(user) : toPublicUserDTO(user),
      },
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to fetch user"
    );
  }
};

export const getAlumniDirectory = async (req, res) => {
  try {
    const authedUser = requireUser(req, res);
    if (!authedUser) return;

    const limit = parseIntParam(req.query?.limit, {
      defaultValue: 50,
      min: 1,
      max: 200,
    });

    const faculty = trimText(req.query?.faculty);
    const major = trimText(req.query?.major);
    const skill = trimText(req.query?.skill);
    const minGpa = parseFloatParam(req.query?.minGpa, {
      defaultValue: null,
      min: 0,
      max: 4,
    });
    const sortBy = trimText(req.query?.sortBy).toLowerCase() || "gpa-desc";

    const query = {
      role: "alumni",
      isApproved: true,
    };

    if (faculty) query.faculty = faculty;
    if (major) query.major = { $regex: escapeRegex(major), $options: "i" };
    if (typeof minGpa === "number") query.gpa = { $gte: minGpa };
    if (skill) {
      query.skills = {
        $elemMatch: { $regex: escapeRegex(skill), $options: "i" },
      };
    }

    let sort = { gpa: -1 };
    if (sortBy === "year-desc") sort = { graduationYear: -1 };
    if (sortBy === "name-asc") sort = { name: 1 };

    const alumni = await User.find(query).sort(sort).limit(limit).lean();

    return res.status(200).json({
      success: true,
      data: alumni.map(toPublicUserDTO),
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to fetch alumni directory"
    );
  }
};

export const getAlumniNetwork = async (req, res) => {
  try {
    const authedUser = requireUser(req, res);
    if (!authedUser) return;

    const role = trimText(authedUser.role).toLowerCase();
    if (role !== "alumni") {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "Only alumni can access the alumni network"
      );
    }

    const alumni = await User.find({ role: "alumni", isApproved: true })
      .sort({ name: 1 })
      .select("name")
      .lean();

    return res.status(200).json({
      success: true,
      data: alumni.map(toAlumniNetworkDTO),
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to fetch alumni network"
    );
  }
};

export const getMyApplications = async (req, res) => {
  try {
    const authedUser = requireUser(req, res);
    if (!authedUser) return;

    const userId = authedUser?._id?.toString?.() || authedUser?.id?.toString?.();
    if (!userId || !isValidObjectId(userId)) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid user id");
    }

    const limit = parseIntParam(req.query?.limit, {
      defaultValue: 100,
      min: 1,
      max: 500,
    });

    const applications = await JobApplication.find({ applicantId: userId })
      .sort({ appliedAt: -1 })
      .limit(limit)
      .lean();

    if (applications.length === 0) {
      return res.status(200).json({
        success: true,
        data: [],
      });
    }

    const jobIds = applications
      .map((a) => a.jobId)
      .filter(Boolean)
      .map((id) => id.toString());

    const jobs = await Job.find({ _id: { $in: jobIds } }).lean();
    const jobsById = new Map(jobs.map((j) => [j._id.toString(), j]));

    const data = applications.map((app) => {
      const jobId = app.jobId?.toString?.() || null;
      const job = jobId ? jobsById.get(jobId) : null;

      return {
        id: app._id.toString(),
        jobId,
        applicantId: app.applicantId?.toString?.() || null,
        status: app.status || "pending",
        appliedAt: app.appliedAt ?? null,
        job: job ? toJobSummaryDTO(job) : null,
      };
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to fetch applications"
    );
  }
};

export const getMyEventRegistrations = async (req, res) => {
  try {
    const authedUser = requireUser(req, res);
    if (!authedUser) return;

    const role = trimText(authedUser.role).toLowerCase();
    if (role !== "alumni") {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "Only alumni can access event registrations"
      );
    }

    const userId = authedUser?._id?.toString?.() || authedUser?.id?.toString?.();
    if (!userId || !isValidObjectId(userId)) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid user id");
    }

    const limit = parseIntParam(req.query?.limit, {
      defaultValue: 2000,
      min: 1,
      max: 5000,
    });

    const registrations = await EventRegistration.find({ userId })
      .sort({ registeredAt: -1 })
      .limit(limit)
      .select("eventId")
      .lean();

    const eventIds = registrations
      .map((r) => r.eventId?.toString?.() || null)
      .filter(Boolean);

    return res.status(200).json({
      success: true,
      data: eventIds,
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to fetch event registrations"
    );
  }
};