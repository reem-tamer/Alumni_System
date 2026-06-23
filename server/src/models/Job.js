import mongoose from "mongoose";

const { Schema } = mongoose;

const jobSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["Full-time", "Part-time", "Contract", "Internship"],
      required: true,
      index: true,
    },
    jobSource: { type: String, enum: ["company", "internal", "external"], default: "company" },
    externalLink: { type: String, trim: true, default: "" },

    location: { type: String, required: true, trim: true },
    requirements: { type: [String], default: [] },
    deadline: { type: Date, index: true },
    postedByUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    postedByName: { type: String, required: true, trim: true },
    applications: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ["open", "closed"], default: "open" },
  },
  {
    timestamps: true,
  }
);

jobSchema.index({ postedByUserId: 1, createdAt: -1 });

const Job = mongoose.model("Job", jobSchema);

export default Job;
