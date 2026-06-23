import mongoose from "mongoose";

const { Schema } = mongoose;

const reactionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: ['like', 'celebrate', 'support', 'insightful'], required: true }
  },
  { _id: false }
);

const postSchema = new Schema(
  {
    authorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    authorName: { type: String, required: true, trim: true },
    authorFaculty: { type: String, trim: true },
    content: { type: String, trim: true, maxlength: 5000, default: "" }, 
    isApproved: { type: Boolean, default: false, index: true },
    image: { type: String },
    attachmentUrl: { type: String },
    attachmentType: { type: String, enum: ['image', 'video', 'document'] },
    attachmentName: { type: String },
    commentsCount: { type: Number, default: 0, min: 0 },
    editedAt: { type: Date },
    reactions: { type: [reactionSchema], default: [] }
  },
  {
    timestamps: true,
  }
);

postSchema.index({ createdAt: -1 });
postSchema.index({ authorId: 1, createdAt: -1 });

const Post = mongoose.model("Post", postSchema);

export default Post;