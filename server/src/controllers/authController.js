import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";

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

const normalizeEmail = (value) => trimText(value).toLowerCase();

const isValidEmail = (value) => {
  if (!value) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
};

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const countDigits = (value) => {
  if (typeof value !== "string") return 0;
  return value.replace(/\D/g, "").length;
};

const getAccessSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("Missing JWT_SECRET in environment variables");
  }
  return secret;
};

const getRefreshSecret = () => {
  return process.env.JWT_REFRESH_SECRET || getAccessSecret();
};

const getAccessExpiresIn = () => process.env.JWT_EXPIRES_IN || "15m";
const getRefreshExpiresIn = () => process.env.JWT_REFRESH_EXPIRES_IN || "30d";

const signAccessToken = (user) => {
  const payload = {
    role: user.role,
    name: user.name,
  };

  return jwt.sign(payload, getAccessSecret(), {
    subject: user._id.toString(),
    expiresIn: getAccessExpiresIn(),
  });
};

const signRefreshToken = (userId) => {
  const payload = {
    type: "refresh",
  };

  return jwt.sign(payload, getRefreshSecret(), {
    subject: userId,
    expiresIn: getRefreshExpiresIn(),
  });
};

const toUserDTO = (user) => {
  const approvalStatus = user.approvalStatus || (user.isApproved ? "approved" : "pending");

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isApproved: Boolean(user.isApproved),
    approvalStatus,
    faculty: user.faculty || null,
    graduationYear:
      typeof user.graduationYear === "number" ? user.graduationYear : null,
    gpa: typeof user.gpa === "number" ? user.gpa : null,
    major: user.major || null,
    companyName: user.companyName || null,
    company: user.company || null,
    jobTitle: user.jobTitle || null,
    bio: user.bio || null,
    phone: user.phone || null,
    linkedin: user.linkedin || null,
    website: user.website || null,
    location: user.location || null,
    skills: Array.isArray(user.skills) ? user.skills : [],
    achievements: Array.isArray(user.achievements) ? user.achievements : [],
    avatar: user.avatar ?? null,
    createdAt: user.createdAt ?? null,
    updatedAt: user.updatedAt ?? null,
  };
};

const issueTokensForUser = (user) => {
  return {
    accessToken: signAccessToken(user),
    refreshToken: signRefreshToken(user._id.toString()),
    tokenType: "Bearer",
  };
};

export const register = async (req, res) => {
  try {
    const body = req.body && typeof req.body === "object" ? req.body : {};

    const email = normalizeEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";
    const requestedRole = trimText(body.role).toLowerCase() || "alumni";

    if (!email) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "email is required");
    }

    if (!isValidEmail(email)) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "email is invalid");
    }

    if (!password) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        "password is required"
      );
    }

    if (password.length < 6) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        "password must be at least 6 characters"
      );
    }
//admin doesnt register only logs in so no need to check for admin role here
    if (!requestedRole || !["alumni", "company"].includes(requestedRole)) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        "role must be alumni or company"
      );
    }
//if user trying to register while already being in the system, 
// user that is already registered only allloweed to log in

    const existingUser = await User.findOne({ email }).lean();
    if (existingUser) {
      return errorResponse(
        res,
        409,
        "EMAIL_ALREADY_IN_USE",
        "Email is already registered"
      );
    }
//password hashing
    const requestedSaltRounds = Number.parseInt(
      process.env.PASSWORD_SALT_ROUNDS || "10",
      10
    );
    const saltRounds =
      Number.isFinite(requestedSaltRounds) &&
      requestedSaltRounds >= 8 &&
      requestedSaltRounds <= 15
        ? requestedSaltRounds
        : 10;

    const passwordHash = await bcrypt.hash(password, saltRounds);

    const name = trimText(body.name);
    const phone = trimText(body.phone);
    const location = trimText(body.location);

    if (phone) {
      const digitCount = countDigits(phone);
      if (digitCount > 12) {
        return errorResponse(
          res,
          400,
          "VALIDATION_ERROR",
          "phone must contain at most 12 digits"
        );
      }
    }

    let userPayload = {
      email,
      passwordHash,
      role: requestedRole,
      phone: phone || undefined,
      location: location || undefined,
    };

    if (requestedRole === "alumni") {
      const faculty = trimText(body.faculty);
      const major = trimText(body.major);
      const graduationYearRaw = body.graduationYear;
      const gpaRaw = body.gpa;

      const graduationYear = Number.isFinite(Number(graduationYearRaw))
        ? Number.parseInt(String(graduationYearRaw), 10)
        : NaN;
      
      let gpa = undefined;
      if (gpaRaw !== undefined && gpaRaw !== null && gpaRaw !== "") {
        gpa = Number.parseFloat(String(gpaRaw));
        if (Number.isNaN(gpa) || gpa < 0 || gpa > 4) {
          return errorResponse(res, 400, "VALIDATION_ERROR", "gpa must be a valid number between 0 and 4");
        }
      }

      if (!name) {
        return errorResponse(res, 400, "VALIDATION_ERROR", "name is required");
      }

      if (!faculty) {
        return errorResponse(
          res,
          400,
          "VALIDATION_ERROR",
          "faculty is required"
        );
      }

      if (!Number.isFinite(graduationYear)) {
        return errorResponse(
          res,
          400,
          "VALIDATION_ERROR",
          "graduationYear is required"
        );
      }

      userPayload = {
        ...userPayload,
        name,
        faculty,
        major: major || undefined,
        graduationYear,
        gpa, 
        isApproved: true,
      };
    }

    if (requestedRole === "company") {
      const companyName = trimText(body.companyName);
      const website = trimText(body.website);

      if (!companyName) {
        return errorResponse(
          res,
          400,
          "VALIDATION_ERROR",
          "companyName is required"
        );
      }

      if (!location) {
        return errorResponse(
          res,
          400,
          "VALIDATION_ERROR",
          "location is required"
        );
      }

      userPayload = {
        ...userPayload,
        name: name || companyName,
        companyName,
        company: trimText(body.company) || companyName,
        website: website || undefined,
        isApproved: false,
        approvalStatus: "pending",
      };
    }

    const user = await User.create(userPayload);

    //user is registered successfully but waiting for admin approval if it's a company, 
    // so we return success with no tokens
    if (user.role === "company" && user.approvalStatus !== "approved") {
      return res.status(201).json({
        success: true,
        data: {
          user: toUserDTO(user),
          accessToken: null,
          refreshToken: null,
          tokenType: "Bearer",
        },
      });
    }

    const tokens = issueTokensForUser(user);

    return res.status(201).json({
      success: true,
      data: {
        user: toUserDTO(user),
        ...tokens,
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return errorResponse(
        res,
        409,
        "EMAIL_ALREADY_IN_USE",
        "Email is already registered"
      );
    }

    if (error?.name === "ValidationError") {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        "Invalid registration data"
      );
    }

    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to register"
    );
  }
};

export const login = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!email || !password) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        "email and password are required"
      );
    }

    //return the user plus the password hash for comparison,
    //  since by default passwordHash is not selected in the User model
    const user = await User.findOne({ email }).select("+passwordHash");

    if (!user) {
      return errorResponse(
        res,
        401,
        "INVALID_CREDENTIALS",
        "Invalid email or password"
      );
    }

    const passwordOk = await bcrypt.compare(password, user.passwordHash);
    if (!passwordOk) {
      return errorResponse(
        res,
        401,
        "INVALID_CREDENTIALS",
        "Invalid email or password"
      );
    }

    if (user.role === "company" && user.approvalStatus !== "approved") {
      const status = user.approvalStatus || (user.isApproved ? "approved" : "pending");
      if (status === "rejected") {
        return errorResponse(
          res,
          403,
          "ACCOUNT_REJECTED",
          "Your company account was rejected by an admin"
        );
      }

      return errorResponse(
        res,
        403,
        "ACCOUNT_PENDING_APPROVAL",
        "Your company account is pending admin approval"
      );
    }

    const tokens = issueTokensForUser(user);

    return res.status(200).json({
      success: true,
      data: {
        user: toUserDTO(user),
        ...tokens,
      },
    });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to login");
  }
};

export const refresh = async (req, res) => {
  try {
    const refreshToken = trimText(req.body?.refreshToken);

    if (!refreshToken) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        "refreshToken is required"
      );
    }

    let payload;
    try {
      payload = jwt.verify(refreshToken, getRefreshSecret());
    } catch (_err) {
      return errorResponse(
        res,
        401,
        "INVALID_REFRESH_TOKEN",
        "Invalid or expired refresh token"
      );
    }

    if (payload?.type !== "refresh") {
      return errorResponse(
        res,
        401,
        "INVALID_REFRESH_TOKEN",
        "Invalid refresh token"
      );
    }

    const userId = payload?.sub;
    if (!userId || !isValidObjectId(userId)) {
      return errorResponse(
        res,
        401,
        "INVALID_REFRESH_TOKEN",
        "Invalid refresh token"
      );
    }

    const user = await User.findById(userId);
    if (!user) {
      return errorResponse(res, 401, "INVALID_REFRESH_TOKEN", "Invalid refresh token");
    }

    if (user.role === "company" && user.approvalStatus !== "approved") {
      const status = user.approvalStatus || (user.isApproved ? "approved" : "pending");
      if (status === "rejected") {
        return errorResponse(
          res,
          403,
          "ACCOUNT_REJECTED",
          "Your company account was rejected by an admin"
        );
      }

      return errorResponse(
        res,
        403,
        "ACCOUNT_PENDING_APPROVAL",
        "Your company account is pending admin approval"
      );
    }

    const accessToken = signAccessToken(user);

    return res.status(200).json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        tokenType: "Bearer",
      },
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to refresh token"
    );
  }
};

export const logout = async (req, res) => {
  return res.status(200).json({
    success: true,
    data: { loggedOut: true },
  });
};

export const getMe = async (req, res) => {
  try {
    if (!req.user) {
      return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    }

    return res.status(200).json({
      success: true,
      data: {
        user: toUserDTO(req.user),
      },
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to fetch current user"
    );
  }
};