import { createAuditLog } from "../services/auditService";
import { Request, Response } from "express";
import { prisma } from "../config/prisma";

// 1. Create Organization
export const createOrganization = async (
  req: Request,
  res: Response
) => {
  try {
    const { name, slug } = req.body;

    if (!name || !slug) {
      return res.status(400).json({
        message: "Organization name and slug are required",
      });
    }

    const userId = res.locals.user.userId;

    const existingOrganization =
      await prisma.organization.findUnique({
        where: { slug },
      });

    if (existingOrganization) {
      return res.status(409).json({
        message: "Organization slug already exists",
      });
    }

    // Find the default FREE plan
    const freePlan = await prisma.plan.findUnique({
      where: { name: "FREE" },
    });

    if (!freePlan) {
      return res.status(500).json({
        message: "Default FREE plan not found",
      });
    }

    // Create organization, owner and subscription
     const organization = await prisma.$transaction(async (tx) => {
    const createdOrganization = await tx.organization.create({
      data: {
        name,
        slug,

        memberships: {
          create: {
            userId,
            role: "OWNER",
          },
        },

        subscription: {
          create: {
            planId: freePlan.id,
            status: "ACTIVE",
          },
        },
      },

      include: {
        subscription: {
          include: {
            plan: true,
          },
        },
      },
    });

      await createAuditLog({
    organizationId: createdOrganization.id,
    userId,
    action: "ORGANIZATION_CREATED",
    description: `Organization ${name} was created`,
    metadata: { name, slug }
  }, tx);

  return createdOrganization;
});

    return res.status(201).json({
      message: "Organization created successfully",
      organization,
    });

  } catch (error) {
    console.error("Organization creation error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};
// 2. Get My Organizations
export const getMyOrganizations = async (
  req: Request,
  res: Response
) => {
  try {
    const userId = res.locals.user.userId;

    const memberships = await prisma.membership.findMany({
      where: {
        userId
      },
      include: {
        organization: true
      }
    });

    return res.status(200).json({
      message: "Organizations fetched successfully",
      organizations: memberships.map((membership) => ({
        id: membership.organization.id,
        name: membership.organization.name,
        slug: membership.organization.slug,
        role: membership.role
      }))
    });

  } catch (error) {
    console.error("Get organizations error:", error);

    return res.status(500).json({
      message: "Something went wrong"
    });
  }
};


// 3. Add Organization Member
export const addOrganizationMember = async (
  req: Request,
  res: Response
) => {
  try {
    const { organizationId, email, role } = req.body;

    if (!organizationId || !email || !role) {
      return res.status(400).json({
        message: "Organization ID, email and role are required"
      });
    }

    const allowedRoles = ["ADMIN", "MEMBER", "VIEWER"];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        message: "Invalid role. Use ADMIN, MEMBER or VIEWER"
      });
    }

    const userId = res.locals.user.userId;

    // Check the logged-in user's membership
    const membership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId,
          organizationId
        }
      }
    });

    if (
      !membership ||
      !["OWNER", "ADMIN"].includes(membership.role)
    ) {
      return res.status(403).json({
        message: "You are not authorized to add members"
      });
    }

    // Only OWNER can assign ADMIN role
    if (role === "ADMIN" && membership.role !== "OWNER") {
      return res.status(403).json({
        message: "Only the organization owner can assign ADMIN role"
      });
    }

    const newUser = await prisma.user.findUnique({
      where: { email }
    });

    if (!newUser) {
      return res.status(404).json({
        message: "User not found. They must register first."
      });
    }

    const existingMembership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: newUser.id,
          organizationId
        }
      }
    });

    if (existingMembership) {
      return res.status(409).json({
        message: "User is already a member"
      });
    }

   const newMembership = await prisma.$transaction(
  async (tx) => {
    // Get organization's subscription and plan
    const subscription = await tx.subscription.findUnique({
      where: { organizationId },
      include: { plan: true }
    });

    // Verify active subscription
    if (
      !subscription ||
      subscription.status !== "ACTIVE" ||
      (subscription.endDate &&
        subscription.endDate <= new Date())
    ) {
      throw new Error("SUBSCRIPTION_INACTIVE");
    }

    // Count existing organization members
    const memberCount = await tx.membership.count({
      where: { organizationId }
    });

    const memberLimit = subscription.plan.memberLimit;

    // Check subscription member limit
    if (
      memberLimit !== null &&
      memberCount >= memberLimit
    ) {
      throw new Error("MEMBER_LIMIT_REACHED");
    }

    // Create membership
  // Create membership
const createdMembership = await tx.membership.create({
  data: {
    userId: newUser.id,
    organizationId,
    role: role as "ADMIN" | "MEMBER" | "VIEWER"
  }
});

// Record audit log
await createAuditLog({
  organizationId,
  userId,
  action: "MEMBER_ADDED",
  description: `${newUser.name} was added as ${role}`,
  metadata: {
    memberUserId: newUser.id,
    email: newUser.email,
    role
  }
}, tx);

return createdMembership;
  },
  {
    isolationLevel: "Serializable"
  }
);

    return res.status(201).json({
      message: "Member added successfully",
      membership: newMembership
    });

  } catch (error) {
  if (error instanceof Error) {
    if (error.message === "MEMBER_LIMIT_REACHED") {
      return res.status(403).json({
        message:
          "Member limit reached. Please upgrade your subscription plan."
      });
    }

    if (error.message === "SUBSCRIPTION_INACTIVE") {
      return res.status(403).json({
        message: "Organization subscription is not active."
      });
    }
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error
  ) {
    if (error.code === "P2034") {
      return res.status(409).json({
        message: "Concurrent request detected. Please try again."
      });
    }

    if (error.code === "P2002") {
      return res.status(409).json({
        message: "User is already a member."
      });
    }
  }

  console.error("Add member error:", error);

  return res.status(500).json({
    message: "Something went wrong"
  });
}
};


// 4. Get Organization Members
export const getOrganizationMembers = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.params.organizationId;

    if (typeof organizationId !== "string" || !organizationId) {
      return res.status(400).json({
        message: "Organization ID is required"
      });
    }

    const userId = res.locals.user.userId;

    // Check whether the logged-in user belongs to this organization
    const membership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId,
          organizationId
        }
      }
    });

    if (!membership) {
      return res.status(403).json({
        message: "You are not a member of this organization"
      });
    }

    // Fetch all members of the organization
    const members = await prisma.membership.findMany({
      where: {
        organizationId
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });

    return res.status(200).json({
      message: "Organization members fetched successfully",
      members: members.map((member) => ({
        id: member.user.id,
        name: member.user.name,
        email: member.user.email,
        role: member.role
      }))
    });

  } catch (error) {
    console.error("Get organization members error:", error);

    return res.status(500).json({
      message: "Something went wrong"
    });
  }
};



// 5. Remove Organization Member
export const removeOrganizationMember = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.params.organizationId;
    const memberUserId = req.params.memberUserId;

    if (
      typeof organizationId !== "string" ||
      !organizationId ||
      typeof memberUserId !== "string" ||
      !memberUserId
    ) {
      return res.status(400).json({
        message: "Organization ID and member user ID are required"
      });
    }

    const userId = res.locals.user.userId;

    // Check the logged-in user's role
    const currentMembership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId,
          organizationId
        }
      }
    });

    if (
      !currentMembership ||
      !["OWNER", "ADMIN"].includes(currentMembership.role)
    ) {
      return res.status(403).json({
        message: "You are not authorized to remove members"
      });
    }

    // Find the member to be removed
    const targetMembership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: memberUserId,
          organizationId
        }
      }
    });

    if (!targetMembership) {
      return res.status(404).json({
        message: "Member not found in this organization"
      });
    }

    // An organization OWNER cannot be removed
    if (targetMembership.role === "OWNER") {
      return res.status(403).json({
        message: "The organization owner cannot be removed"
      });
    }

    // ADMIN cannot remove another ADMIN
    if (
      currentMembership.role === "ADMIN" &&
      targetMembership.role === "ADMIN"
    ) {
      return res.status(403).json({
        message: "ADMIN cannot remove another ADMIN"
      });
    }
await prisma.$transaction(async (tx) => {
  await tx.membership.delete({
    where: {
      userId_organizationId: {
        userId: memberUserId,
        organizationId
      }
    }
  });

  await createAuditLog({
    organizationId,
    userId,
    action: "MEMBER_REMOVED",
    description: "A member was removed from the organization",
    metadata: {
      memberUserId,
      previousRole: targetMembership.role
    }
  }, tx);
});

    return res.status(200).json({
      message: "Member removed successfully"
    });

  } catch (error) {
    console.error("Remove member error:", error);

    return res.status(500).json({
      message: "Something went wrong"
    });
  }
};



 // 6. Update Organization Member Role
export const updateMemberRole = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.params.organizationId;
    const memberUserId = req.params.memberUserId;
    const { role } = req.body;

    if (
      typeof organizationId !== "string" ||
      !organizationId ||
      typeof memberUserId !== "string" ||
      !memberUserId
    ) {
      return res.status(400).json({
        message: "Organization ID and member user ID are required"
      });
    }

    const allowedRoles = ["ADMIN", "MEMBER", "VIEWER"];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        message: "Invalid role. Use ADMIN, MEMBER or VIEWER"
      });
    }

    const userId = res.locals.user.userId;

    // Only the OWNER can change member roles
    const currentMembership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId,
          organizationId
        }
      }
    });

    if (!currentMembership || currentMembership.role !== "OWNER") {
      return res.status(403).json({
        message: "Only the organization owner can update member roles"
      });
    }

    // Find the target member
    const targetMembership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: memberUserId,
          organizationId
        }
      }
    });

    if (!targetMembership) {
      return res.status(404).json({
        message: "Member not found in this organization"
      });
    }

    if (targetMembership.role === "OWNER") {
      return res.status(403).json({
        message: "Organization owner's role cannot be changed"
      });
    }
const updatedMembership = await prisma.$transaction(
  async (tx) => {
    const updated = await tx.membership.update({
      where: {
        userId_organizationId: {
          userId: memberUserId,
          organizationId
        }
      },
      data: {
        role
      }
    });

    await createAuditLog({
      organizationId,
      userId,
      action: "ROLE_UPDATED",
      description: `Member role changed from ${targetMembership.role} to ${role}`,
      metadata: {
        memberUserId,
        oldRole: targetMembership.role,
        newRole: role
      }
    }, tx);

    return updated;
  }
);

    return res.status(200).json({
      message: "Member role updated successfully",
      membership: updatedMembership
    });

  } catch (error) {
    console.error("Update member role error:", error);

    return res.status(500).json({
      message: "Something went wrong"
    });
  }
};
