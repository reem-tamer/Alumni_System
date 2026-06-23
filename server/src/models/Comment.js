import mongoose from "mongoose";

const { Schema } = mongoose;

const commentSchema = new Schema(
  {
    postId: {
      type: Schema.Types.ObjectId,
      ref: "Post",
      required: true,
      index: true,
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    authorName: { type: String, required: true, trim: true },
    content: { type: String, required: true, trim: true, maxlength: 2000 },
    editedAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

commentSchema.index({ postId: 1, createdAt: 1 });

const Comment = mongoose.model("Comment", commentSchema);

export default Comment;
