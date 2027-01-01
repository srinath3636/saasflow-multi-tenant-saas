import { prisma } from "../src/config/prisma";

async function main() {
  const freePlan = await prisma.plan.findUnique({
    where: { name: "FREE" },
  });

  if (!freePlan) {
    throw new Error("FREE plan not found");
  }

  const organizations = await prisma.organization.findMany({
    where: {
      subscription: null,
    },
  });

  for (const organization of organizations) {
    await prisma.subscription.upsert({
      where: {
        organizationId: organization.id,
      },
      update: {},
      create: {
        organizationId: organization.id,
        planId: freePlan.id,
        status: "ACTIVE",
      },
    });

    console.log(
      `FREE subscription assigned to ${organization.name}`
    );
  }

  console.log("Subscription backfill completed!");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });