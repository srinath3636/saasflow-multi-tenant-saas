
import { Router } from "express";

import {
  createOrganization,
  getMyOrganizations,
  addOrganizationMember,
  getOrganizationMembers,
  removeOrganizationMember,
  updateMemberRole
} from "../controllers/organizationController";

import { authMiddleware } from "../middleware/authMiddleware";

const router = Router();

router.post("/", authMiddleware, createOrganization);

router.get("/my", authMiddleware, getMyOrganizations);

router.post("/members", authMiddleware, addOrganizationMember);

router.get(
  "/:organizationId/members",
  authMiddleware,
  getOrganizationMembers
);

router.delete(
  "/:organizationId/members/:memberUserId",
  authMiddleware,
  removeOrganizationMember
);

router.patch(
  "/:organizationId/members/:memberUserId/role",
  authMiddleware,
  updateMemberRole
);

export default router;
