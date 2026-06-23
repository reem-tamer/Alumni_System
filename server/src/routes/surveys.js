import { Router } from "express";
import {
  createSurvey,
  deleteSurvey,
  listSurveyResponses,
  listMySurveySubmissions,
  listSurveys,
  submitSurveyResponse,
  updateSurvey,
} from "../controllers/surveyController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/", listSurveys);
router.post("/", requireAuth, requireRole("admin"), createSurvey);
router.patch("/:surveyId", requireAuth, requireRole("admin"), updateSurvey);
router.delete("/:surveyId", requireAuth, requireRole("admin"), deleteSurvey);
router.post(
  "/:surveyId/responses",
  requireAuth,
  requireRole("alumni"),
  submitSurveyResponse
);
router.get(
  "/me/submissions",
  requireAuth,
  requireRole("alumni"),
  listMySurveySubmissions
);
router.get(
  "/:surveyId/responses",
  requireAuth,
  requireRole("admin"),
  listSurveyResponses
);

export default router;
