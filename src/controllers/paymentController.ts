import { Request, Response } from "express";
import { prisma } from "../config/prisma";

// 1. Create Mock Payment
export const createPayment = async (
  req: Request,
  res: Response
) => {
  try {
    const { organizationId, planId } = req.body;
    const userId = res.locals.user.userId;

    if (!organizationId || !planId) {
      return res.status(400).json({
        message: "Organization ID and plan ID are required",
      });
    }

    // Verify owner permission
    const membership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId,
          organizationId,
        },
      },
    });

    if (!membership || membership.role !== "OWNER") {
      return res.status(403).json({
        message: "Only the organization owner can make payments",
      });
    }

    // Fetch selected plan
    const plan = await prisma.plan.findUnique({
      where: { id: planId },
    });

    if (!plan) {
      return res.status(404).json({
        message: "Plan not found",
      });
    }

    if (plan.price <= 0) {
      return res.status(400).json({
        message: "This plan does not require payment",
      });
    }

    // Check current subscription
    const subscription = await prisma.subscription.findUnique({
      where: { organizationId },
      include: { plan: true },
    });

    if (!subscription) {
      return res.status(404).json({
        message: "Subscription not found",
      });
    }

    if (
      subscription.status === "ACTIVE" &&
      plan.price <= subscription.plan.price
    ) {
      return res.status(400).json({
        message: "Please select a higher subscription plan",
      });
    }

    // Create pending mock payment
    const payment = await prisma.payment.create({
      data: {
        organizationId,
        planId,
        amount: plan.price,
        currency: "INR",
        provider: "MOCK",
        status: "PENDING",
      },
      include: {
        plan: true,
      },
    });

    return res.status(201).json({
      message: "Mock payment created successfully",
      payment,
    });

  } catch (error) {
    console.error("Create payment error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

export const verifyPayment = async (
  req: Request,
  res: Response
) => {
  try {
    const { paymentId, success } = req.body;
    const userId = res.locals.user.userId;

    if (
      typeof paymentId !== "string" ||
      typeof success !== "boolean"
    ) {
      return res.status(400).json({
        message: "Payment ID and payment result are required",
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { id: paymentId },
        include: { plan: true },
      });

      if (!payment) {
        throw new Error("PAYMENT_NOT_FOUND");
      }

      const membership = await tx.membership.findUnique({
        where: {
          userId_organizationId: {
            userId,
            organizationId: payment.organizationId,
          },
        },
      });

      if (!membership || membership.role !== "OWNER") {
        throw new Error("ACCESS_DENIED");
      }

      if (payment.provider !== "MOCK") {
        throw new Error("INVALID_PROVIDER");
      }

      if (payment.status !== "PENDING") {
        throw new Error("ALREADY_PROCESSED");
      }

      if (!success) {
        const failedPayment = await tx.payment.update({
          where: { id: paymentId },
          data: { status: "FAILED" },
        });

        return {
          payment: failedPayment,
          subscription: null,
        };
      }

      const currentSubscription =
        await tx.subscription.findUnique({
          where: {
            organizationId: payment.organizationId,
          },
          include: { plan: true },
        });

      if (!currentSubscription) {
        throw new Error("SUBSCRIPTION_NOT_FOUND");
      }

      if (
        currentSubscription.status === "ACTIVE" &&
        payment.plan.price <= currentSubscription.plan.price
      ) {
        throw new Error("INVALID_UPGRADE");
      }

      const startDate = new Date();
      const endDate = new Date(
        startDate.getTime() + 30 * 24 * 60 * 60 * 1000
      );

      const updatedPayment = await tx.payment.update({
        where: { id: paymentId },
        data: {
          status: "SUCCESS",
          paidAt: startDate,
        },
      });

      const subscription = await tx.subscription.update({
        where: {
          organizationId: payment.organizationId,
        },
        data: {
          planId: payment.planId,
          status: "ACTIVE",
          startDate,
          endDate,
        },
        include: { plan: true },
      });

      return {
        payment: updatedPayment,
        subscription,
      };
    }, {
      isolationLevel: "Serializable",
    });

    return res.status(200).json({
      message: success
        ? "Mock payment successful. Subscription upgraded!"
        : "Mock payment failed",
      ...result,
    });

  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "PAYMENT_NOT_FOUND") {
      return res.status(404).json({
        message: "Payment not found",
      });
    }

    if (message === "ACCESS_DENIED") {
      return res.status(403).json({
        message: "Only the owner can verify payments",
      });
    }

    if (message === "ALREADY_PROCESSED") {
      return res.status(409).json({
        message: "Payment already processed",
      });
    }

    if (message === "INVALID_UPGRADE") {
      return res.status(400).json({
        message: "Invalid subscription upgrade",
      });
    }

    if (message === "INVALID_PROVIDER") {
      return res.status(400).json({
        message: "Only mock payments are supported",
      });
    }

    if (message === "SUBSCRIPTION_NOT_FOUND") {
      return res.status(404).json({
        message: "Subscription not found",
      });
    }

    if (
      (error as { code?: string }).code === "P2034"
    ) {
      return res.status(409).json({
        message: "Concurrent payment detected. Please retry.",
      });
    }

    console.error("Verify payment error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

export const getPaymentHistory = async (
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

    if (!membership || membership.role !== "OWNER") {
      return res.status(403).json({
        message: "Only the owner can view payment history",
      });
    }

    const payments = await prisma.payment.findMany({
      where: { organizationId },
      include: { plan: true },
      orderBy: { createdAt: "desc" },
    });

    return res.status(200).json({
      message: "Payment history fetched successfully",
      payments,
    });

  } catch (error) {
    console.error("Payment history error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};