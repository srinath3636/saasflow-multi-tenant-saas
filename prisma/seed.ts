import "dotenv/config";
import { prisma } from "../src/config/prisma";

async function main() {
  const plans = [
    {
      name: "FREE",
      price: 0,
      memberLimit: 5,
      auditLogs: false,
      usageTracking: true,
    },
    {
      name: "PRO",
      price: 499,
      memberLimit: 25,
      auditLogs: true,
      usageTracking: true,
    },
    {
      name: "ENTERPRISE",
      price: 1499,
      memberLimit: null,
      auditLogs: true,
      usageTracking: true,
    },
  ];

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { name: plan.name },
      update: plan,
      create: plan,
    });
  }

  console.log("Subscription plans created successfully!");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });