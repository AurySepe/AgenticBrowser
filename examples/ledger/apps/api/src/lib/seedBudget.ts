import type { PrismaClient } from "../generated/prisma/client.js";

export const DEFAULT_MONTH = "2026-10";

export async function ensureDefaultMonthlyBudget(prisma: PrismaClient) {
  const existing = await prisma.monthlyBudget.findUnique({
    where: { month: DEFAULT_MONTH },
    include: {
      categoryLimits: true,
      expenses: { orderBy: [{ date: "desc" }, { createdAt: "desc" }] },
    },
  });
  if (existing !== null) return existing;

  return prisma.monthlyBudget.create({
    data: {
      month: DEFAULT_MONTH,
      title: "October 2026 Personal Budget",
      totalLimit: 2000,
      currency: "EUR",
      categoryLimits: {
        create: [
          { category: "ACCOMMODATION", limitAmount: 1200 },
          { category: "FOOD", limitAmount: 380 },
          { category: "TRANSPORT", limitAmount: 280 },
          { category: "TRAVEL", limitAmount: 200 },
          { category: "ENTERTAINMENT", limitAmount: 120 },
          { category: "UTILITIES", limitAmount: 160 },
          { category: "OTHER", limitAmount: 100 },
        ],
      },
      expenses: {
        create: [
          {
            title: "Apartment Rent",
            category: "ACCOMMODATION",
            amount: 950,
            date: "2026-10-01",
            notes: "Monthly rent",
            status: "PAID",
          },
          {
            title: "Electricity & Fiber Internet",
            category: "UTILITIES",
            amount: 130,
            date: "2026-10-03",
            notes: "Home utilities",
            status: "PAID",
          },
          {
            title: "Groceries",
            category: "FOOD",
            amount: 280,
            date: "2026-10-06",
            notes: "Supermarket & fresh market",
            status: "PAID",
          },
          {
            title: "Monthly Transit Pass",
            category: "TRANSPORT",
            amount: 60,
            date: "2026-10-02",
            notes: "Local metro & bus pass",
            status: "PAID",
          },
        ],
      },
    },
    include: {
      categoryLimits: true,
      expenses: { orderBy: [{ date: "desc" }, { createdAt: "desc" }] },
    },
  });
}
