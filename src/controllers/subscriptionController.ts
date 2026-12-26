import { Request, Response } from "express";
import { prisma } from "../config/prisma";

// Get all available plans
export const getPlans = async (
  req: Request,
  res: Response
) => {
  try {
    const plans = await prisma.plan.findMany({
      orderBy: { price: "asc" },
    });

    return res.status(200).json({
      message: "Plans fetched successfully",
      plans,
    });
  } catch (error) {
    console.error("Get plans error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

// Get organization subscription
export const getSubscription = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.params.organizationId;
    const userId = res.locals.user.userId;

    if (typeof organizationId !== "string") {
      return res.status(400).json({
        message: "Invalid organization ID",
      });
    }

    const membership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId,
          organizationId,
        },
      },
    });

    if (!membership) {
      return res.status(403).json({
        message: "Access denied",
      });
    }

    const subscription = await prisma.subscription.findUnique({
      where: { organizationId },
      include: { plan: true },
    });

    if (!subscription) {
      return res.status(404).json({
        message: "Subscription not found",
      });
    }

    return res.status(200).json({
      message: "Subscription fetched successfully",
      subscription,
    });
  } catch (error) {
    console.error("Get subscription error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};