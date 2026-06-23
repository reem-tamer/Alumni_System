import mongoose from "mongoose";

const { Schema } = mongoose;

const surveyQuestionSchema = new Schema(
  {
    questionId: { type: String, required: true, trim: true },
    text: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["radio", "checkbox", "textarea", "select", "date"],
      required: true,
    },
    options: { type: [String], default: [] },
    required: { type: Boolean, default: false },
  },
  { _id: false }
);

const surveySchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    deadline: { type: Date, required: true },
    status: {
      type: String,
      enum: ["active", "closed"],
      default: "active",
      index: true,
    },
    responses: { type: Number, default: 0, min: 0 },
    questions: {
      type: [surveyQuestionSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "Survey must include at least one question",
      },
    },
    createdByUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

surveySchema.index({ status: 1, deadline: 1 });

const Survey = mongoose.model("Survey", surveySchema);

export default Survey;
