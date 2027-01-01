import paymentRoutes from "./routes/paymentRoutes";
import subscriptionRoutes from "./routes/subscriptionRoutes";
import organizationRoutes from "./routes/organizationRoutes";
import authRoutes from "./routes/authRoutes";
import { prisma } from "./config/prisma";
import express from "express";
import cors from "cors";

const app = express();

app.use(cors());
app.use(express.json());
app.use("/api/payments", paymentRoutes);

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/organizations", organizationRoutes);
app.use("/api/subscriptions", subscriptionRoutes);

app.get("/", (req, res) => {
  res.send("SaaS Starter Backend is running!");
});

app.get("/health/db", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.json({
      status: "success",
      message: "Database connected successfully!"
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      status: "error",
      message: "Database connection failed"
    });
  }
});

export default app;