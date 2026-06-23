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

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const getCompanyApprovalStatus = (user) => {
  return user?.approvalStatus || (user?.isApproved ? "approved" : "pending");
};

const getAccessSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("Missing JWT_SECRET in environment variables");
  }
  return secret;
};

const getBearerToken = (req) => {
  const header = req.headers?.authorization;
  if (!header) return null;

  const [scheme, token] = header.split(" ");
  if (!scheme || scheme.toLowerCase() !== "bearer" || !token) return null;

  return token;
};

const attachUserFromToken = async (req, res, { token, optional }) => {
  if (!token) {
    if (optional) {
      req.user = null;
      return true;
    }

    errorResponse(res, 401, "UNAUTHORIZED", "Missing Bearer access token");
    return false;
  }

  let payload;
  try {
    payload = jwt.verify(token, getAccessSecret());
  } catch (_err) {
    errorResponse(res, 401, "UNAUTHORIZED", "Invalid or expired access token");
    return false;
  }

  const userId = payload?.sub;
  if (!userId || !isValidObjectId(userId)) {
    errorResponse(res, 401, "UNAUTHORIZED", "Invalid access token");
    return false;
  }

  const user = await User.findById(userId).lean();
  if (!user) {
    errorResponse(res, 401, "UNAUTHORIZED", "User not found");
    return false;
  }

  if (user.role === "company" && getCompanyApprovalStatus(user) !== "approved") {
    const approvalStatus = getCompanyApprovalStatus(user);
    if (approvalStatus === "rejected") {
      errorResponse(
        res,
        403,
        "ACCOUNT_REJECTED",
        "Your company account was rejected by an admin"
      );
      return false;
    }

    errorResponse(
      res,
      403,
      "ACCOUNT_PENDING_APPROVAL",
      "Your company account is pending admin approval"
    );
    return false;
  }

  req.user = user;
  req.auth = { token, payload };
  return true;
};

export const requireAuth = async (req, res, next) => {
  try {
    const token = getBearerToken(req);
    const ok = await attachUserFromToken(req, res, { token, optional: false });
    if (!ok) return;
    return next();
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Auth failed");
  }
};

export const optionalAuth = async (req, res, next) => {
  try {
    const token = getBearerToken(req);
    const ok = await attachUserFromToken(req, res, { token, optional: true });
    if (!ok) return;
    return next();
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Auth failed");
  }
};

export const requireRole = (...roles) => {
  const allowed = roles.map((role) => String(role).toLowerCase());

  return (req, res, next) => {
    const role = String(req.user?.role || "").toLowerCase();

    if (!role) {
      return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    }

    if (!allowed.includes(role)) {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "You do not have permission to perform this action"
      );
    }

    return next();
  };
};