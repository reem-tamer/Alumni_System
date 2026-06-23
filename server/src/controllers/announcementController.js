import mongoose from "mongoose";
import Announcement from "../models/Announcement.js";

//helper functions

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

const getActor = (req) => {
  const user = req.user || null;

  return {
    id: user?._id?.toString?.() || user?.id?.toString?.() || null,
    name: trimText(user?.name),
    role: trimText(user?.role).toLowerCase() || null,
  };
};

const toDTO = (announcement) => {
  return {
    id: announcement._id.toString(),
    title: announcement.title,
    content: announcement.content,
    authorId: announcement.authorId?.toString() || null,
    authorName: announcement.authorName,
    author: announcement.authorName,
    date: announcement.createdAt
      ? new Date(announcement.createdAt).toISOString().split("T")[0]
      : null,
    createdAt: announcement.createdAt,
    updatedAt: announcement.updatedAt,
    editedAt: announcement.editedAt || null,
  };
};

//endpoints

export const listAnnouncements = async (_req, res) => {
  try { 
    //created at -1 --> descending order (newest first)
    const announcements = await Announcement.find().sort({ createdAt: -1 }).lean();

    return res.status(200).json({
      success: true,
      data: announcements.map(toDTO),
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to list announcements"
    );
  }
};

export const createAnnouncement = async (req, res) => {
  try {
    const title = trimText(req.body?.title);
    const content = trimText(req.body?.content);

    if (!title) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "title is required");
    }

    if (!content) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "content is required");
    }

    const actor = getActor(req);

    if (!actor.id || !actor.name) {
      return errorResponse(
        res,
        401,
        "UNAUTHORIZED",
        "Authenticated user is required to create announcement"
      );
    }

    if (!isValidObjectId(actor.id)) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid user id");
    }

    const announcement = await Announcement.create({
      title,
      content,
      authorId: actor.id,
      authorName: actor.name,
    });

    return res.status(201).json({
      success: true,
      data: toDTO(announcement),
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to create announcement"
    );
  }
};

export const updateAnnouncement = async (req, res) => {
  try {
    const { announcementId } = req.params;

    if (!isValidObjectId(announcementId)) {
      return errorResponse(
        res,
        400,
        "INVALID_ANNOUNCEMENT_ID",
        "announcementId is invalid"
      );
    }

    const announcement = await Announcement.findById(announcementId);

    if (!announcement) {
      return errorResponse(res, 404, "NOT_FOUND", "Announcement not found");
    }

    const actor = getActor(req);

    if (
      actor.id &&
      actor.role !== "admin" &&
      actor.id !== announcement.authorId.toString()
    ) {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "You do not have permission to update this announcement"
      );
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const hasTitle = Object.hasOwn(body, "title");
    const hasContent = Object.hasOwn(body, "content");

    if (!hasTitle && !hasContent) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        "Provide title or content to update"
      );
    }

    if (hasTitle) {
      const nextTitle = trimText(body.title);
      if (!nextTitle) {
        return errorResponse(res, 400, "VALIDATION_ERROR", "title cannot be empty");
      }
      announcement.title = nextTitle;
    }

    if (hasContent) {
      const nextContent = trimText(body.content);
      if (!nextContent) {
        return errorResponse(res, 400, "VALIDATION_ERROR", "content cannot be empty");
      }
      announcement.content = nextContent;
    }

    announcement.editedAt = new Date();
    await announcement.save();

    return res.status(200).json({
      success: true,
      data: toDTO(announcement),
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to update announcement"
    );
  }
};

export const deleteAnnouncement = async (req, res) => {
  try {
    const { announcementId } = req.params;

    if (!isValidObjectId(announcementId)) {
      return errorResponse(
        res,
        400,
        "INVALID_ANNOUNCEMENT_ID",
        "announcementId is invalid"
      );
    }

    const announcement = await Announcement.findById(announcementId);

    if (!announcement) {
      return errorResponse(res, 404, "NOT_FOUND", "Announcement not found");
    }

    const actor = getActor(req);

    if (
      actor.id &&
      actor.role !== "admin" &&
      actor.id !== announcement.authorId.toString()
    ) {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "You do not have permission to delete this announcement"
      );
    }

    await announcement.deleteOne();

    return res.status(200).json({
      success: true,
      data: {
        id: announcementId,
        deleted: true,
      },
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to delete announcement"
    );
  }
};