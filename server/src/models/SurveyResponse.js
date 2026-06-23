import mongoose from "mongoose";

const { Schema } = mongoose;

const surveyAnswerSchema = new Schema(
  {
    questionId: { type: String, required: true, trim: true },
    value: { type: Schema.Types.Mixed, required: true },
  },
  { _id: false }
);

const surveyResponseSchema = new Schema(
  {
    surveyId: {
      type: Schema.Types.ObjectId,
      ref: "Survey",
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    answers: {
      type: [surveyAnswerSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "Survey response must include at least one answer",
      },
    },
    submittedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
  }
);

surveyResponseSchema.index({ surveyId: 1, userId: 1 }, { unique: true });
surveyResponseSchema.index({ surveyId: 1, submittedAt: -1 });

const SurveyResponse = mongoose.model("SurveyResponse", surveyResponseSchema);

export default SurveyResponse;
