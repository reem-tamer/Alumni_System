import mongoose from "mongoose";
import Announcement from "../models/Announcement.js";
import Event from "../models/Event.js";
import Job from "../models/Job.js";
import Post from "../models/Post.js";
import Survey from "../models/Survey.js";
import User from "../models/User.js";
import JobApplication from "../models/JobApplication.js";
import EventRegistration from "../models/EventRegistration.js";

// Helpers

const errorResponse = (res, status, code, message) =>
  res.status(status).json({ success: false, error: { code, message } });

const trimText = (v) => (typeof v === "string" ? v.trim() : "");

const isValidObjectId = (v) => mongoose.Types.ObjectId.isValid(v);

const toUserDTO = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
  isApproved: user.isApproved ?? true,
  approvalStatus: user.approvalStatus || (user.isApproved === false ? "pending" : "approved"),
  faculty: user.faculty ?? null,
  graduationYear: user.graduationYear ?? null,
  gpa: user.gpa ?? null,
  major: user.major ?? null,
  companyName: user.companyName ?? null,
  jobTitle: user.jobTitle ?? null,
  bio: user.bio ?? null,
  phone: user.phone ?? null,
  linkedin: user.linkedin ?? null,
  website: user.website ?? null,
  location: user.location ?? null,
  skills: Array.isArray(user.skills) ? user.skills : [],
  avatar: user.avatar ?? null,
  createdAt: user.createdAt ?? null,
});

// Endpoints

export const listUsers = async (req, res) => {
  try {
    const search = trimText(req.query?.search);
    const role = trimText(req.query?.role).toLowerCase();

    const query = {};
    if (role && ["alumni", "admin", "company"].includes(role)) query.role = role;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    const users = await User.find(query).sort({ createdAt: -1 }).lean();

    return res.status(200).json({ success: true, data: users.map(toUserDTO) });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to list users");
  }
};

export const updateUserApproval = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!isValidObjectId(userId)) {
      return errorResponse(res, 400, "INVALID_USER_ID", "userId is invalid");
    }

    const user = await User.findById(userId);
    if (!user) return errorResponse(res, 404, "NOT_FOUND", "User not found");

    if (user.role !== "company") {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Approval only applies to company accounts");
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    if (!Object.hasOwn(body, "approved")) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "approved field is required");
    }

    user.isApproved = Boolean(body.approved);
    user.approvalStatus = user.isApproved ? "approved" : "rejected";
    await user.save();

    return res.status(200).json({ success: true, data: toUserDTO(user) });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to update user approval");
  }
};

export const approvePost = async (req, res) => {
  try {
    const { postId } = req.params;
    if (!isValidObjectId(postId)) {
      return errorResponse(res, 400, "INVALID_POST_ID", "postId is invalid");
    }

    const post = await Post.findById(postId);
    if (!post) return errorResponse(res, 404, "NOT_FOUND", "Post not found");

    const body = req.body && typeof req.body === "object" ? req.body : {};
    if (!Object.hasOwn(body, "approved")) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "approved field is required");
    }

    post.isApproved = Boolean(body.approved);
    await post.save();

    return res.status(200).json({
      success: true,
      data: {
        id: post._id.toString(),
        isApproved: post.isApproved,
      },
    });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to update post approval");
  }
};

export const analyticsOverview = async (req, res) => {
  try {
    const [posts, jobs, events, announcements, surveys, users] = await Promise.all([
      Post.countDocuments(),
      Job.countDocuments(),
      Event.countDocuments(),
      Announcement.countDocuments(),
      Survey.countDocuments(),
      User.countDocuments(),
    ]);

    return res.status(200).json({
      success: true,
      data: { posts, jobs, events, announcements, surveys, users },
    });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to get analytics overview");
  }
};

export const analyticsPostsByFaculty = async (req, res) => {
  try {
    const groups = await Post.aggregate([
      {
        $lookup: {
          from: "users",
          localField: "authorId",
          foreignField: "_id",
          as: "author",
        },
      },
      { $unwind: "$author" },
      { $match: { "author.role": "alumni" } },
      {
        $group: {
          _id: {
            $ifNull: [
              "$author.faculty",
              { $ifNull: ["$authorFaculty", "Unknown"] },
            ],
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
    ]);

    return res.status(200).json({
      success: true,
      data: groups.map((g) => ({ name: g._id, count: g.count })),
    });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to get posts by faculty");
  }
};

export const analyticsJobsByType = async (req, res) => {
  try {
    const groups = await Job.aggregate([
      { $group: { _id: "$type", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    return res.status(200).json({
      success: true,
      data: groups.map((g) => ({ name: g._id, count: g.count })),
    });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to get jobs by type");
  }
};

export const analyticsAlumniByGraduationYear = async (req, res) => {
  try {
    const groups = await User.aggregate([
      { $match: { role: "alumni" } },
      { $group: { _id: { $ifNull: ["$graduationYear", "Unknown"] }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);

    return res.status(200).json({
      success: true,
      data: groups.map((g) => ({ name: String(g._id), count: g.count })),
    });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to get alumni by graduation year");
  }
};

export const analyticsEventPopularity = async (req, res) => {
  try {
    const events = await Event.find()
      .select("title registered")
      .sort({ registered: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: events.map((e) => ({
        id: e._id.toString(),
        name: e.title,
        count: e.registered ?? 0,
      })),
    });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to get event popularity");
  }
};

export const deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!isValidObjectId(userId)) {
      return errorResponse(res, 400, "INVALID_USER_ID", "userId is invalid");
    }

    const user = await User.findById(userId);
    if (!user) return errorResponse(res, 404, "NOT_FOUND", "User not found");

    const userApplications = await JobApplication.find({ applicantId: user._id });
    const jobIdsToDecrement = userApplications.map(app => app.jobId);
    if (jobIdsToDecrement.length > 0) {
      await Job.updateMany(
        { _id: { $in: jobIdsToDecrement } },
        { $inc: { applications: -1 } }
      );
    }

    // 2. Decrement Event Registration counters
    const userEvents = await EventRegistration.find({ userId: user._id });
    const eventIdsToDecrement = userEvents.map(e => e.eventId);
    if (eventIdsToDecrement.length > 0) {
      await Event.updateMany(
        { _id: { $in: eventIdsToDecrement } },
        { $inc: { registered: -1 } }
      );
    }

    await Promise.all([
      JobApplication.deleteMany({ applicantId: user._id }),
      EventRegistration.deleteMany({ userId: user._id }),
      Post.deleteMany({ authorId: user._id }),
    ]);

    // If the deleted user is a company, delete all jobs they posted and applications to those jobs
    if (user.role === 'company') {
      const companyJobs = await Job.find({ postedByUserId: user._id });
      const jobIds = companyJobs.map(j => j._id);
      
      await JobApplication.deleteMany({ jobId: { $in: jobIds } });
      await Job.deleteMany({ postedByUserId: user._id });
    }

    // Finally, remove the user from the database
    await user.deleteOne();

    return res.status(200).json({
      success: true,
      data: { id: userId, deleted: true },
    });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to delete user");
  }
};