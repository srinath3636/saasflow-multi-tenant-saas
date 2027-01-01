import { Router } from "express";

import {
  createPayment,
  verifyPayment,
  getPaymentHistory,
} from "../controllers/paymentController";

import { authMiddleware } from "../middleware/authMiddleware";

const router = Router();

router.post("/create", authMiddleware, createPayment);

router.post("/verify", authMiddleware, verifyPayment);

router.get(
  "/history/:organizationId",
  authMiddleware,
  getPaymentHistory
);

export default router;