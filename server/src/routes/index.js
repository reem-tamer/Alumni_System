import { Router } from "express";
import adminRouter from "./admin.js";
import announcementsRouter from "./announcements.js";
import authRouter from "./auth.js";
import eventsRouter from "./events.js";
import jobsRouter from "./jobs.js";
import postsRouter from "./posts.js";
import surveysRouter from "./surveys.js";
import usersRouter from "./users.js";

const router = Router();

router.use("/v1/auth", authRouter);
router.use("/v1/users", usersRouter);
router.use("/v1/posts", postsRouter);
router.use("/v1/jobs", jobsRouter);
router.use("/v1/events", eventsRouter);
router.use("/v1/announcements", announcementsRouter);
router.use("/v1/surveys", surveysRouter);
router.use("/v1/admin", adminRouter);

router.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

export default router;
