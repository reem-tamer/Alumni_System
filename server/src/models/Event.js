import mongoose from "mongoose";

const { Schema } = mongoose;

const eventSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    date: { type: Date, required: true, index: true },
    time: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    capacity: { type: Number, required: true, min: 1 },
    registered: { type: Number, default: 0, min: 0 },
    organizer: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["Reunion", "Career", "Workshop", "Networking"],
      required: true,
      index: true,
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

eventSchema.index({ category: 1, date: 1 });

const Event = mongoose.model("Event", eventSchema);

export default Event;
