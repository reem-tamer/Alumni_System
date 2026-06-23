import mongoose from "mongoose";
import Event from "../models/Event.js";
import EventRegistration from "../models/EventRegistration.js";
import User from "../models/User.js";

const fail = (res, status, message, code = "ERROR") => {
  return res.status(status).json({
    success: false,
    error: { code, message },
  });
};

const isObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const dateOnly = (value) =>
  value ? new Date(value).toISOString().split("T")[0] : null;

const EVENT_FIELDS =
  "title description date time location capacity registered organizer category";

const CATEGORIES = ["Reunion", "Career", "Workshop", "Networking"];
const normalizeCategory = (value) => {
  const t = String(value ?? "").trim().toLowerCase();
  return t ? CATEGORIES.find((c) => c.toLowerCase() === t) : "";
};

const toEventDTO = (event) => {
  return {
    id: event._id.toString(),
    title: event.title,
    description: event.description,
    date: dateOnly(event.date),
    time: event.time,
    location: event.location,
    capacity: event.capacity,
    registered: typeof event.registered === "number" ? event.registered : 0,
    organizer: event.organizer,
    category: event.category,
  };
};

const toUserDTO = (user) => {
  return {
    id: user._id.toString(),
    name: user.name ?? null,
    email: user.email ?? null,
    role: user.role ?? null,
    faculty: user.faculty ?? null,
    graduationYear:
      typeof user.graduationYear === "number" ? user.graduationYear : null,
  };
};

export const listEvents = async (req, res) => {
  try {
    const limit = Math.max(
      1,
      Math.min(1000, Number.parseInt(String(req.query?.limit ?? ""), 10) || 200)
    );

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const upcoming = await Event.find({ date: { $gte: today } })
      .select(EVENT_FIELDS)
      .sort({ date: 1, time: 1 })
      .limit(limit)
      .lean();

    const remaining = Math.max(0, limit - upcoming.length);
    const past =
      remaining > 0
        ? await Event.find({ date: { $lt: today } })
            .select(EVENT_FIELDS)
            .sort({ date: -1, time: -1 })
            .limit(remaining)
            .lean()
        : [];

    const events = [...upcoming, ...past];

    const allRegs = await EventRegistration.find().lean();
    const attendeeIds = [...new Set(allRegs.map(r => r.userId?.toString()).filter(Boolean))];
    
    const existingUsers = await User.find({ _id: { $in: attendeeIds } }).select('_id').lean();
    const existingUserIds = new Set(existingUsers.map(u => u._id.toString()));
    
    // find registrations that belong to deleted users
    const ghostRegs = allRegs.filter(reg => !existingUserIds.has(reg.userId?.toString()));
    
    if (ghostRegs.length > 0) {
      const ghostRegIds = ghostRegs.map(r => r._id);
      
      // delete ghost registrations permanently
      await EventRegistration.deleteMany({ _id: { $in: ghostRegIds } });
      
      // recalculate event registration counters for affected events
      const affectedEventIds = [...new Set(ghostRegs.map(reg => reg.eventId?.toString()).filter(Boolean))];
      for (const eId of affectedEventIds) {
        const actualCount = await EventRegistration.countDocuments({ eventId: eId });
        await Event.updateOne({ _id: eId }, { registered: actualCount });
        
        // Update the counter in the current response
        const eventInRes = events.find(e => e._id.toString() === eId);
        if (eventInRes) eventInRes.registered = actualCount;
      }
    }

    return res.status(200).json({
      success: true,
      data: events.map(toEventDTO),
    });
  } catch (_error) {
    return fail(res, 500, "Failed to list events", "INTERNAL_SERVER_ERROR");
  }
};

export const createEvent = async (req, res) => {
  try {
    const body = req.body && typeof req.body === "object" ? req.body : {};

    const title = String(body.title ?? "").trim();
    const description = String(body.description ?? "").trim();
    const time = String(body.time ?? "").trim();
    const location = String(body.location ?? "").trim();
    const organizer = String(body.organizer ?? "").trim() || String(req.user?.name ?? "").trim();
    const capacity = Number.parseInt(String(body.capacity ?? ""), 10);
    const category = normalizeCategory(body.category);

    if (!title) return fail(res, 400, "title is required", "VALIDATION_ERROR");
    if (!description) return fail(res, 400, "description is required", "VALIDATION_ERROR");
    if (!body.date) return fail(res, 400, "date is required", "VALIDATION_ERROR");
    if (!time) return fail(res, 400, "time is required", "VALIDATION_ERROR");
    if (!location) return fail(res, 400, "location is required", "VALIDATION_ERROR");
    if (!Number.isFinite(capacity) || capacity < 1) {
      return fail(res, 400, "capacity must be a number >= 1", "VALIDATION_ERROR");
    }
    if (!category) {
      return fail(res, 400, `category is required (allowed: ${CATEGORIES.join(", ")})`, "VALIDATION_ERROR");
    }

    const event = await Event.create({
      title,
      description,
      date: body.date,
      time,
      location,
      capacity,
      organizer,
      category,
      createdByUserId: req.user._id,
    });

    return res.status(201).json({ success: true, data: toEventDTO(event) });
  } catch (error) {
    if (error?.name === "ValidationError" || error?.name === "CastError") {
      return fail(res, 400, "Invalid event data", "VALIDATION_ERROR");
    }
    return fail(res, 500, "Failed to create event", "INTERNAL_SERVER_ERROR");
  }
};

export const updateEvent = async (req, res) => {
  try {
    const { eventId } = req.params;
    if (!isObjectId(eventId)) {
      return fail(res, 400, "eventId is invalid", "INVALID_EVENT_ID");
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const allowed = ["title", "description", "date", "time", "location", "capacity", "organizer", "category"];

    const updates = {};
    for (const key of allowed) {
      if (body[key] !== undefined) updates[key] = body[key];
    }

    if (Object.keys(updates).length === 0) {
      return fail(res, 400, "Provide at least one field to update", "VALIDATION_ERROR");
    }

    for (const key of ["title", "description", "time", "location", "organizer"]) {
      if (updates[key] !== undefined) {
        const trimmed = String(updates[key] ?? "").trim();
        if (!trimmed) return fail(res, 400, `${key} cannot be empty`, "VALIDATION_ERROR");
        updates[key] = trimmed;
      }
    }

    if (updates.date !== undefined) {
      const d = new Date(updates.date);
      if (isNaN(d.getTime())) return fail(res, 400, "date is invalid", "VALIDATION_ERROR");
      updates.date = d;
    }

    const event = await Event.findById(eventId);
    if (!event) {
      return fail(res, 404, "Event not found", "NOT_FOUND");
    }

    if (updates.category !== undefined) {
      const category = normalizeCategory(updates.category);
      if (!category) {
        return fail(
          res,
          400,
          `category is invalid (allowed: ${CATEGORIES.join(", ")})`,
          "VALIDATION_ERROR"
        );
      }
      updates.category = category;
    }

    if (updates.capacity !== undefined) {
      const nextCapacity = Number.parseInt(String(updates.capacity ?? ""), 10);
      if (!Number.isFinite(nextCapacity) || nextCapacity < 1) {
        return fail(
          res,
          400,
          "capacity must be a number >= 1",
          "VALIDATION_ERROR"
        );
      }

      const registered = typeof event.registered === "number" ? event.registered : 0;
      if (nextCapacity < registered) {
        return fail(
          res,
          409,
          `capacity cannot be less than current registrations (${registered})`,
          "CAPACITY_TOO_LOW"
        );
      }

      updates.capacity = nextCapacity;
    }

    Object.assign(event, updates);
    await event.save();

    return res.status(200).json({
      success: true,
      data: toEventDTO(event),
    });
  } catch (error) {
    if (error?.name === "ValidationError" || error?.name === "CastError") {
      return fail(res, 400, "Invalid event data", "VALIDATION_ERROR");
    }
    return fail(res, 500, "Failed to update event", "INTERNAL_SERVER_ERROR");
  }
};

export const deleteEvent = async (req, res) => {
  try {
    const { eventId } = req.params;
    if (!isObjectId(eventId)) {
      return fail(res, 400, "eventId is invalid", "INVALID_EVENT_ID");
    }

    const deleted = await Event.findByIdAndDelete(eventId).lean();
    if (!deleted) {
      return fail(res, 404, "Event not found", "NOT_FOUND");
    }

    await EventRegistration.deleteMany({ eventId });

    return res.status(200).json({
      success: true,
      data: { id: eventId, deleted: true },
    });
  } catch (_error) {
    return fail(res, 500, "Failed to delete event", "INTERNAL_SERVER_ERROR");
  }
};

export const registerForEvent = async (req, res) => {
  try {
    const { eventId } = req.params;
    if (!isObjectId(eventId)) {
      return fail(res, 400, "eventId is invalid", "INVALID_EVENT_ID");
    }

    const event = await Event.findById(eventId).select("date").lean();

    if (!event) {
      return fail(res, 404, "Event not found", "NOT_FOUND");
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (event.date < today) {
      return fail(
        res,
        409,
        "You cannot register for a past event",
        "EVENT_PASSED"
      );
    }

    const userId = req.user._id;
    try {
      await EventRegistration.create({ eventId, userId });
    } catch (error) {
      if (error?.code === 11000) {
        return fail(
          res,
          409,
          "You are already registered for this event",
          "ALREADY_REGISTERED"
        );
      }
      throw error;
    }

    let updated;
    try {
      updated = await Event.findOneAndUpdate(
        { _id: eventId, $expr: { $lt: ["$registered", "$capacity"] } },
        { $inc: { registered: 1 } },
        { new: true }
      )
        .select(EVENT_FIELDS)
        .lean();
    } catch (error) {
      await EventRegistration.deleteOne({ eventId, userId }).catch(() => {});
      throw error;
    }

    if (!updated) {
      await EventRegistration.deleteOne({ eventId, userId }).catch(() => {});
      return fail(res, 409, "This event is full", "EVENT_FULL");
    }

    return res.status(201).json({
      success: true,
      data: toEventDTO(updated),
    });
  } catch (_error) {
    return fail(
      res,
      500,
      "Failed to register for event",
      "INTERNAL_SERVER_ERROR"
    );
  }
};

export const unregisterFromEvent = async (req, res) => {
  try {
    const { eventId } = req.params;
    if (!isObjectId(eventId)) {
      return fail(res, 400, "eventId is invalid", "INVALID_EVENT_ID");
    }

    const registration = await EventRegistration.findOneAndDelete({
      eventId,
      userId: req.user._id,
    });

    if (!registration) {
      return fail(
        res,
        404,
        "You are not registered for this event",
        "NOT_REGISTERED"
      );
    }

    let updated;
    try {
      updated = await Event.findOneAndUpdate(
        { _id: eventId, registered: { $gt: 0 } },
        { $inc: { registered: -1 } },
        { new: true }
      )
        .select(EVENT_FIELDS)
        .lean();
    } catch (error) {
      await EventRegistration.create({ eventId, userId: req.user._id }).catch(
        () => {}
      );
      throw error;
    }

    const event =
      updated ||
      (await Event.findById(eventId).select(EVENT_FIELDS).lean());

    if (!event) {
      return res.status(200).json({
        success: true,
        data: { unregistered: true },
      });
    }

    return res.status(200).json({
      success: true,
      data: toEventDTO(event),
    });
  } catch (_error) {
    return fail(
      res,
      500,
      "Failed to unregister from event",
      "INTERNAL_SERVER_ERROR"
    );
  }
};

export const listEventAttendees = async (req, res) => {
  try {
    const { eventId } = req.params;
    if (!isObjectId(eventId)) {
      return fail(res, 400, "eventId is invalid", "INVALID_EVENT_ID");
    }

    const exists = await Event.exists({ _id: eventId });
    if (!exists) {
      return fail(res, 404, "Event not found", "NOT_FOUND");
    }

    const limit = Math.max(
      1,
      Math.min(2000, Number.parseInt(String(req.query?.limit ?? ""), 10) || 200)
    );

    const registrations = await EventRegistration.find({ eventId })
      .sort({ registeredAt: -1 })
      .limit(limit)
      .populate({
        path: "userId",
        select: "name email role faculty graduationYear",
      })
      .lean();

    const data = registrations
      .map((r) => (r.userId && typeof r.userId === "object" ? r.userId : null))
      .filter(Boolean)
      .map(toUserDTO);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (_error) {
    return fail(
      res,
      500,
      "Failed to list event attendees",
      "INTERNAL_SERVER_ERROR"
    );
  }
};
