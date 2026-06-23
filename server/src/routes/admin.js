import { Router } from "express";
import {
  analyticsAlumniByGraduationYear,
  analyticsEventPopularity,
  analyticsJobsByType,
  analyticsOverview,
  analyticsPostsByFaculty,
  approvePost,
  listUsers,
  updateUserApproval,
  deleteUser, 
} from "../controllers/adminController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.use(requireAuth, requireRole("admin"));

router.get("/users", listUsers);
router.delete("/users/:userId", deleteUser);
router.patch("/users/:userId/approval", updateUserApproval);
router.patch("/posts/:postId/approve", approvePost);
router.get("/analytics/overview", analyticsOverview);
router.get("/analytics/posts-by-faculty", analyticsPostsByFaculty);
router.get("/analytics/jobs-by-type", analyticsJobsByType);
router.get("/analytics/alumni-by-graduation-year", analyticsAlumniByGraduationYear);
router.get("/analytics/event-popularity", analyticsEventPopularity);

export default router;