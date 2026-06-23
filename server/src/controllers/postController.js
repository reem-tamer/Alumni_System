import mongoose from "mongoose";
import Comment from "../models/Comment.js";
import Post from "../models/Post.js";
import User from "../models/User.js";
import cloudinary from "../config/cloudinary.js";
import { containsProfanity } from "../utils/profanity.js";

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

const parseBoolParam = (value, defaultValue) => {
  if (value === undefined || value === null || value === "") return defaultValue;
  const normalized = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "y", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "n", "off"].includes(normalized)) return false;
  return defaultValue;
};

const getActor = (req) => {
  const user = req.user || null;

  return {
    id: user?._id?.toString?.() || user?.id?.toString?.() || null,
    name: trimText(user?.name),
    role: trimText(user?.role).toLowerCase() || null,
    faculty: trimText(user?.faculty) || null,
    avatar: trimText(user?.avatar) || null,
  };
};

const toIdString = (value) => {
  if (!value) return null;
  if (typeof value === "string") return value;
  if (typeof value.toString === "function") return value.toString();
  return null;
};

const canManage = (actor, authorId) => {
  if (!actor?.id) return false;
  return actor.id === String(authorId);
};

const canDelete = (actor, authorId) => {
  if (!actor?.id) return false;
  if (actor.role === "admin") return true;
  return actor.id === String(authorId);
};

//   authorRole to differentiate admins from alumni
const toCommentDTO = (comment, { authorAvatar, authorRole } = {}) => {
  return {
    id: comment._id.toString(),
    postId: comment.postId?.toString?.() || null,
    authorId: comment.authorId?.toString?.() || null,
    authorName: comment.authorName,
    authorAvatar: authorAvatar ?? null,
    authorRole: authorRole || "alumni", 
    content: comment.content,
    timestamp: comment.createdAt || null,
    createdAt: comment.createdAt || null,
    updatedAt: comment.updatedAt || null,
    editedAt: comment.editedAt || null,
  };
};

const toPostDTO = (post, { comments, authorAvatar, avatarsByUserId, namesByUserId, rolesByUserId, authorRole } = {}) => {
  const safeComments = Array.isArray(comments) ? comments : [];

  return {
    id: post._id.toString(),
    authorId: post.authorId?.toString?.() || null,
    authorName: post.authorName,
    authorFaculty: post.authorFaculty || null,
    authorAvatar: authorAvatar ?? null,
    authorRole: authorRole || (rolesByUserId ? rolesByUserId.get(post.authorId?.toString()) : "alumni"), 
    content: post.content,
    isApproved: typeof post.isApproved === "boolean" ? post.isApproved : false,
    image: post.image || null,
    // Return attachment details
    attachmentUrl: post.attachmentUrl || null,
    attachmentType: post.attachmentType || null,
    attachmentName: post.attachmentName || null,
    commentsCount:
      typeof post.commentsCount === "number" ? post.commentsCount : safeComments.length,

    reactions: Array.isArray(post.reactions) ? post.reactions.map(r => {
      const rId = r.userId?.toString?.() || r.userId;
      return {
        userId: rId,
        type: r.type,
        name: namesByUserId?.get(rId) || "Alumni",
        avatar: avatarsByUserId?.get(rId) || null,
        role: rolesByUserId?.get(rId) || "alumni" 
      };
    }) : [],
    timestamp: post.createdAt || null,
    createdAt: post.createdAt || null,
    updatedAt: post.updatedAt || null,
    editedAt: post.editedAt || null,
    comments: safeComments.map((comment) => {
      const authorId = toIdString(comment.authorId);
      const avatar = authorId ? avatarsByUserId?.get(authorId) : null;
      const role = authorId ? rolesByUserId?.get(authorId) : "alumni"; 
      return toCommentDTO(comment, { authorAvatar: avatar ?? null, authorRole: role });
    }),
  };
};

// Endpoints

export const listPosts = async (req, res) => {
  try {
    const limit = parseIntParam(req.query?.limit, {
      defaultValue: 50,
      min: 1,
      max: 200,
    });
    const includeComments = parseBoolParam(req.query?.includeComments, true);

    const actor = getActor(req);
    const query = {};
    if (!actor.id) {
      query.isApproved = true;
    } else if (actor.role !== "admin") {
      query.$or = [{ isApproved: true }, { authorId: actor.id }];
    }

    const posts = await Post.find(query).sort({ createdAt: -1 }).limit(limit).lean();
    if (posts.length === 0) {
      return res.status(200).json({ success: true, data: [] });
    }

    const userIds = new Set();
    for (const post of posts) {
      const id = toIdString(post.authorId);
      if (id) userIds.add(id);
      
      // Collect user IDs from reactions to fetch their names/avatars
      if (Array.isArray(post.reactions)) {
        for (const r of post.reactions) {
          const rId = toIdString(r.userId);
          if (rId) userIds.add(rId);
        }
      }
    }

    let comments = [];
    if (includeComments) {
      const postIds = posts.map((post) => post._id);
      comments = await Comment.find({ postId: { $in: postIds } })
        .sort({ createdAt: 1 })
        .lean();

      for (const comment of comments) {
        const id = toIdString(comment.authorId);
        if (id) userIds.add(id);
      }
    }

    // fetch name, avatar, and role for all users
    const users = await User.find({ _id: { $in: Array.from(userIds) } })
      .select("_id name avatar role")
      .lean();

    const validUserIds = new Set(users.map(u => u._id.toString()));

    const avatarsByUserId = new Map(
      users.map((u) => [u._id.toString(), u.avatar || null])
    );
    const namesByUserId = new Map(
      users.map((u) => [u._id.toString(), u.name || "Alumni"])
    );
    const rolesByUserId = new Map(
      users.map((u) => [u._id.toString(), u.role || "alumni"])
    ); 

    const commentsByPostId = new Map();
    for (const comment of comments) {
      if (!validUserIds.has(comment.authorId.toString())) continue;

      const postId = comment.postId.toString();
      const list = commentsByPostId.get(postId) || [];
      list.push(comment);
      commentsByPostId.set(postId, list);
    }

    return res.status(200).json({
      success: true,
        data: posts
        .filter(post => validUserIds.has(post.authorId.toString()))
        .map((post) => {
          const list = commentsByPostId.get(post._id.toString()) || [];
          const authorId = toIdString(post.authorId);
          const authorAvatar = authorId ? avatarsByUserId.get(authorId) : null;
          return toPostDTO(post, { comments: list, authorAvatar, avatarsByUserId, namesByUserId, rolesByUserId });
        }),
    });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to list posts");
  }
};

const uploadToCloudinary = (buffer, options) =>
  new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(options, (error, result) => {
        if (error) {
          console.error("Cloudinary Error:", error);
          reject(new Error(error.message || "Cloudinary file upload rejected. Check your Cloudinary account settings."));
        }
        else resolve(result);
      })
      .end(buffer);
  });

const extractPublicId = (url, isRaw = false) => {
  const parts = url.split("/");
  const uploadIndex = parts.indexOf("upload");
  if (uploadIndex === -1) return null;
  const pathAfterUpload = parts.slice(uploadIndex + 2).join("/");
  if (isRaw) return pathAfterUpload; // Keep extension for documents
  return pathAfterUpload.replace(/\.[^/.]+$/, ""); // Remove extension for media
};

export const createPost = async (req, res) => {
  try {
    const content = trimText(req.body?.content);
    
    const uploadedFile = req.file || (req.files && req.files.length > 0 ? req.files[0] : null);

    // Allow empty text ONLY if a file is attached
    if (!content && !uploadedFile) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Content or attachment is required");
    }

    if (content && containsProfanity(content)) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        "This post cannot be posted because it contains profanity"
      );
    }

    const actor = getActor(req);
    if (!actor.id || !actor.name) {
      return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    }

    if (!isValidObjectId(actor.id)) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid user id");
    }

    let attachmentUrl = null;
    let attachmentType = null;
    let attachmentName = null;

    if (uploadedFile) {
      let rType = "auto";
      const options = { folder: "alumni-system/posts" };

      if (uploadedFile.mimetype.startsWith("video/")) {
        rType = "video";
        options.resource_type = "video";
      } else if (uploadedFile.mimetype.startsWith("image/")) { 
        rType = "image";
        options.resource_type = "image";
      } else {
        rType = "raw"; 
        options.resource_type = "raw";
        // Clean filename so Cloudinary accepts it securely
        options.public_id = uploadedFile.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
      }

      const result = await uploadToCloudinary(uploadedFile.buffer, options);
      
      attachmentUrl = result.secure_url;
      attachmentName = uploadedFile.originalname;

      if (rType === "video") {
        attachmentType = "video";
      } else {
        attachmentType = "image";
      }
    }

    const post = await Post.create({
      authorId: actor.id,
      authorName: actor.name,
      authorFaculty: actor.faculty || undefined,
      content: content || "",
      commentsCount: 0,
      isApproved: actor.role === "admin",
      attachmentUrl,
      attachmentType,
      attachmentName
    });

    return res.status(201).json({
      success: true,
      data: toPostDTO(post, {
        comments: [],
        authorAvatar: actor.avatar || null,
        authorRole: actor.role || "alumni", 
        avatarsByUserId: new Map(),
        namesByUserId: new Map(),
        rolesByUserId: new Map() 
      }),
    });
  } catch (error) {
    console.error("Create Post Error:", error);
    if (error?.name === "ValidationError") {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid post data");
    }
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", error.message || "Failed to create post");
  }
};

export const updatePost = async (req, res) => {
  try {
    const { postId } = req.params;

    if (!isValidObjectId(postId)) {
      return errorResponse(res, 400, "INVALID_POST_ID", "postId is invalid");
    }

    const post = await Post.findById(postId);
    if (!post) {
      return errorResponse(res, 404, "NOT_FOUND", "Post not found");
    }

    const actor = getActor(req);
    if (!actor.id) {
      return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    }

    if (!canManage(actor, post.authorId?.toString?.() || "")) {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "You do not have permission to update this post"
      );
    }

    if (actor.role === "admin") {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "Admins can delete posts but cannot edit them"
      );
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const hasContent = Object.hasOwn(body, "content");

    if (!hasContent) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        "Provide content to update"
      );
    }

    const nextContent = trimText(body.content);

    if (nextContent && containsProfanity(nextContent)) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        "This post cannot be updated because it contains profanity"
      );
    }
    
    // Prevent deleting text if there is no image/attachment
    if (!nextContent && !post.attachmentUrl && !post.image) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Post cannot be completely empty");
    }

    post.content = nextContent || "";
    post.editedAt = new Date();
    await post.save();

    const comments = await Comment.find({ postId: post._id })
      .sort({ createdAt: 1 })
      .lean();

    const commentAuthorIds = Array.from(
      new Set(comments.map((c) => toIdString(c.authorId)).filter(Boolean))
    );
    const users = commentAuthorIds.length
      ? await User.find({ _id: { $in: commentAuthorIds } }).select("_id name avatar role").lean() 
      : [];
      
    const validUserIds = new Set(users.map(u => u._id.toString()));
    const validComments = comments.filter(c => validUserIds.has(c.authorId.toString()));

    const avatarsByUserId = new Map(users.map((u) => [u._id.toString(), u.avatar || null]));
    const namesByUserId = new Map(users.map((u) => [u._id.toString(), u.name || "Alumni"]));
    const rolesByUserId = new Map(users.map((u) => [u._id.toString(), u.role || "alumni"])); 

    return res.status(200).json({
      success: true,
      data: toPostDTO(post, {
        comments,
        authorAvatar: actor.avatar || null,
        authorRole: actor.role || "alumni", 
        avatarsByUserId,
        namesByUserId,
        rolesByUserId 
      }),
    });
  } catch (error) {
    if (error?.name === "ValidationError") {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid post data");
    }

    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to update post");
  }
};

export const deletePost = async (req, res) => {
  try {
    const { postId } = req.params;

    if (!isValidObjectId(postId)) {
      return errorResponse(res, 400, "INVALID_POST_ID", "postId is invalid");
    }

    const post = await Post.findById(postId);
    if (!post) {
      return errorResponse(res, 404, "NOT_FOUND", "Post not found");
    }

    const actor = getActor(req);
    if (!actor.id) {
      return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    }

    if (!canDelete(actor, post.authorId?.toString?.() || "")) {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "You do not have permission to delete this post"
      );
    }

    const imageUrl = post.image || null;
    const attachmentUrl = post.attachmentUrl || null;
    const attachmentType = post.attachmentType || null;

    await Promise.all([
      Comment.deleteMany({ postId: post._id }),
      post.deleteOne(),
    ]);

    // Securely destroy raw files and media based on correct resource type
    const urlToDelete = attachmentUrl || imageUrl;
    if (urlToDelete) {
      let rType = "image";
      if (attachmentType === "video") rType = "video";
      else if (urlToDelete.includes("/raw/upload/")) rType = "raw";

      const publicId = extractPublicId(urlToDelete, rType === "raw");
      if (publicId) {
        cloudinary.uploader.destroy(publicId, { resource_type: rType }).catch(() => {});
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        id: postId,
        deleted: true,
      },
    });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to delete post");
  }
};

export const listComments = async (req, res) => {
  try {
    const { postId } = req.params;

    if (!isValidObjectId(postId)) {
      return errorResponse(res, 400, "INVALID_POST_ID", "postId is invalid");
    }

    const postExists = await Post.exists({ _id: postId });
    if (!postExists) {
      return errorResponse(res, 404, "NOT_FOUND", "Post not found");
    }

    const limit = parseIntParam(req.query?.limit, {
      defaultValue: 200,
      min: 1,
      max: 500,
    });

    const comments = await Comment.find({ postId })
      .sort({ createdAt: 1 })
      .limit(limit)
      .lean();

    const authorIds = Array.from(
      new Set(comments.map((c) => toIdString(c.authorId)).filter(Boolean))
    );
    const users = authorIds.length
      ? await User.find({ _id: { $in: authorIds } }).select("_id avatar role").lean() 
      : [];

    const validUserIds = new Set(users.map(u => u._id.toString()));

    const avatarsByUserId = new Map(
      users.map((u) => [u._id.toString(), u.avatar || null])
    );
    const rolesByUserId = new Map(
      users.map((u) => [u._id.toString(), u.role || "alumni"])
    ); 

    return res.status(200).json({
      success: true,
      data: comments
        .filter(comment => validUserIds.has(comment.authorId.toString())) 
        .map((comment) => {
          const authorId = toIdString(comment.authorId);
          const authorAvatar = authorId ? avatarsByUserId.get(authorId) : null;
          const authorRole = authorId ? rolesByUserId.get(authorId) : "alumni"; 
          return toCommentDTO(comment, { authorAvatar, authorRole });
      }),
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to list comments"
    );
  }
};

export const createComment = async (req, res) => {
  try {
    const { postId } = req.params;

    if (!isValidObjectId(postId)) {
      return errorResponse(res, 400, "INVALID_POST_ID", "postId is invalid");
    }

    const content = trimText(req.body?.content);
    if (!content) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "content is required");
    }

    if (containsProfanity(content)) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        "This comment cannot be posted because it contains profanity"
      );
    }

    const actor = getActor(req);
    if (!actor.id || !actor.name) {
      return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    }

    const post = await Post.findById(postId);
    if (!post) {
      return errorResponse(res, 404, "NOT_FOUND", "Post not found");
    }

    const comment = await Comment.create({
      postId,
      authorId: actor.id,
      authorName: actor.name,
      content,
    });

    await Post.updateOne({ _id: postId }, { $inc: { commentsCount: 1 } });

    return res.status(201).json({
      success: true,
      data: toCommentDTO(comment, { authorAvatar: actor.avatar || null, authorRole: actor.role || "alumni" }), 
    });
  } catch (error) {
    if (error?.name === "ValidationError") {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid comment data");
    }

    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to create comment"
    );
  }
};

export const updateComment = async (req, res) => {
  try {
    const { postId, commentId } = req.params;

    if (!isValidObjectId(postId)) {
      return errorResponse(res, 400, "INVALID_POST_ID", "postId is invalid");
    }

    if (!isValidObjectId(commentId)) {
      return errorResponse(
        res,
        400,
        "INVALID_COMMENT_ID",
        "commentId is invalid"
      );
    }

    const comment = await Comment.findOne({ _id: commentId, postId });
    if (!comment) {
      return errorResponse(res, 404, "NOT_FOUND", "Comment not found");
    }

    const actor = getActor(req);
    if (!actor.id) {
      return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    }

    if (!canManage(actor, comment.authorId?.toString?.() || "")) {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "You do not have permission to update this comment"
      );
    }

    if (actor.role === "admin") {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "Admins can delete comments but cannot edit them"
      );
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const hasContent = Object.hasOwn(body, "content");

    if (!hasContent) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        "Provide content to update"
      );
    }

    const nextContent = trimText(body.content);
    if (!nextContent) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "content cannot be empty");
    }

    if (containsProfanity(nextContent)) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        "This comment cannot be updated because it contains profanity"
      );
    }

    comment.content = nextContent;
    comment.editedAt = new Date();
    await comment.save();

    return res.status(200).json({
      success: true,
      data: toCommentDTO(comment, { authorAvatar: actor.avatar || null, authorRole: actor.role || "alumni" }), 
    });
  } catch (error) {
    if (error?.name === "ValidationError") {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid comment data");
    }

    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to update comment"
    );
  }
};

export const deleteComment = async (req, res) => {
  try {
    const { postId, commentId } = req.params;

    if (!isValidObjectId(postId)) {
      return errorResponse(res, 400, "INVALID_POST_ID", "postId is invalid");
    }

    if (!isValidObjectId(commentId)) {
      return errorResponse(
        res,
        400,
        "INVALID_COMMENT_ID",
        "commentId is invalid"
      );
    }

    const comment = await Comment.findOne({ _id: commentId, postId });
    if (!comment) {
      return errorResponse(res, 404, "NOT_FOUND", "Comment not found");
    }

    const actor = getActor(req);
    if (!actor.id) {
      return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    }

    if (!canDelete(actor, comment.authorId?.toString?.() || "")) {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "You do not have permission to delete this comment"
      );
    }

    await comment.deleteOne();

    await Post.updateOne(
      { _id: postId, commentsCount: { $gt: 0 } },
      { $inc: { commentsCount: -1 } }
    );

    return res.status(200).json({
      success: true,
      data: {
        id: commentId,
        deleted: true,
      },
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to delete comment"
    );
  }
};

export const toggleReaction = async (req, res) => {
  try {
    const { postId } = req.params;
    const { type } = req.body;

    if (!isValidObjectId(postId)) return errorResponse(res, 400, "INVALID_POST_ID", "postId is invalid");
    
    const validTypes = ['like', 'celebrate', 'support', 'insightful'];
    if (!validTypes.includes(type)) return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid reaction type");

    const actor = getActor(req);
    if (!actor.id) return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");

    const post = await Post.findById(postId);
    if (!post) return errorResponse(res, 404, "NOT_FOUND", "Post not found");

    // Check if user already reacted
    const existingReactionIndex = post.reactions.findIndex(r => r.userId?.toString() === actor.id);

    if (existingReactionIndex > -1) {
      if (post.reactions[existingReactionIndex].type === type) {
        // If clicking the same reaction, remove it (Unlike)
        post.reactions.splice(existingReactionIndex, 1);
      } else {
        // If clicking a different reaction, update it
        post.reactions[existingReactionIndex].type = type;
      }
    } else {
      // New reaction
      post.reactions.push({ userId: actor.id, type });
    }

    await post.save();

    const plainReactions = Array.isArray(post.reactions) ? [...post.reactions] : [];
    
    //  Fetch users to return names, avatars, and ROLES back to frontend
    const populatedReactions = await Promise.all(plainReactions.map(async r => {
      const u = await User.findById(r.userId).select("name avatar role").lean(); 
      return {
        userId: r.userId.toString(),
        type: r.type,
        name: u?.name || "Alumni",
        avatar: u?.avatar || null,
        role: u?.role || "alumni" 
      };
    }));

    return res.status(200).json({
      success: true,
      data: populatedReactions
    });
  } catch (error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to toggle reaction");
  }
};