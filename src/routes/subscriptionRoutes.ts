import { Router } from "express";
import {
  getPlans,
  getSubscription,
} from "../controllers/subscriptionController";

import { authMiddleware } from "../middleware/authMiddleware";

const router = Router();

// Get all available plans
router.get("/plans", getPlans);

// Get organization subscription
router.get(
  "/:organizationId",
  authMiddleware,
  getSubscription
);

export default router;