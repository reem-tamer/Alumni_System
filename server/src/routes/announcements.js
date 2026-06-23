import { Router } from "express";
import {
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncements,
  updateAnnouncement,
} from "../controllers/announcementController.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/", listAnnouncements);
router.post("/", requireAuth, createAnnouncement);
router.patch("/:announcementId", requireAuth, updateAnnouncement);
router.delete("/:announcementId", requireAuth, deleteAnnouncement);

export default router;