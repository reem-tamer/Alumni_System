import { Router } from "express";
import {
  getAlumniDirectory,
  getAlumniNetwork,
  getMyApplications,
  getMyEventRegistrations,
  getMyProfile,
  getUserById,
  uploadMyAvatar,
  updateMyProfile,
} from "../controllers/userController.js";
import { requireAuth } from "../middleware/auth.js";
import { uploadImage } from "../middleware/upload.js";

const router = Router();

router.use(requireAuth);

router.get("/me", getMyProfile);
router.patch("/me", updateMyProfile);
router.post("/me/avatar", uploadImage, uploadMyAvatar);
router.get("/me/applications", getMyApplications);
router.get("/me/event-registrations", getMyEventRegistrations);
router.get("/alumni", getAlumniDirectory);
router.get("/network", getAlumniNetwork);
router.get("/:userId", getUserById);

export default router;