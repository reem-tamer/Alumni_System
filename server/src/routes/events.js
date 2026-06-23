import { Router } from "express";
import {
  createEvent,
  deleteEvent,
  listEventAttendees,
  listEvents,
  registerForEvent,
  unregisterFromEvent,
  updateEvent,
} from "../controllers/eventController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/", listEvents);
router.post("/", requireAuth, requireRole("admin"), createEvent);
router.patch("/:eventId", requireAuth, requireRole("admin"), updateEvent);
router.delete("/:eventId", requireAuth, requireRole("admin"), deleteEvent);
router.post(
  "/:eventId/register",
  requireAuth,
  requireRole("alumni"),
  registerForEvent
);
router.delete(
  "/:eventId/register",
  requireAuth,
  requireRole("alumni"),
  unregisterFromEvent
);
router.get(
  "/:eventId/attendees",
  requireAuth,
  requireRole("admin"),
  listEventAttendees
);

export default router;
