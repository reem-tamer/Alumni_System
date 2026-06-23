import { Router } from "express";
import {
  acceptJobApplicant,
  applyToJob,
  createJob,
  deleteJob,
  listJobApplicants,
  listJobs,
  updateJob,
  getAcceptedPlacements 
} from "../controllers/jobController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/", listJobs);

router.get("/analytics/placements", requireAuth, requireRole("admin"), getAcceptedPlacements);

router.post("/", requireAuth, requireRole("admin", "company"), createJob);
router.patch(
  "/:jobId",
  requireAuth,
  requireRole("admin", "company"),
  updateJob
);
router.delete(
  "/:jobId",
  requireAuth,
  requireRole("admin", "company"),
  deleteJob
);
router.post("/:jobId/apply", requireAuth, requireRole("alumni"), applyToJob);
router.get(
  "/:jobId/applicants",
  requireAuth,
  requireRole("admin", "company"),
  listJobApplicants
);
router.patch(
  "/:jobId/applicants/:applicationId/accept",
  requireAuth,
  requireRole("admin", "company"),
  acceptJobApplicant
);

export default router;