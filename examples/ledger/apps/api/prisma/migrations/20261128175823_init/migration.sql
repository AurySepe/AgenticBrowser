-- CreateTable
CREATE TABLE "MonthlyBudget" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "month" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "totalLimit" REAL NOT NULL DEFAULT 2200,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "CategoryLimit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "monthlyBudgetId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "limitAmount" REAL NOT NULL,
    CONSTRAINT "CategoryLimit_monthlyBudgetId_fkey" FOREIGN KEY ("monthlyBudgetId") REFERENCES "MonthlyBudget" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Expense" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "monthlyBudgetId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'OTHER',
    "amount" REAL NOT NULL,
    "date" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "sourceRef" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Expense_monthlyBudgetId_fkey" FOREIGN KEY ("monthlyBudgetId") REFERENCES "MonthlyBudget" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyBudget_month_key" ON "MonthlyBudget"("month");

-- CreateIndex
CREATE UNIQUE INDEX "CategoryLimit_monthlyBudgetId_category_key" ON "CategoryLimit"("monthlyBudgetId", "category");

-- CreateIndex
CREATE INDEX "Expense_monthlyBudgetId_date_idx" ON "Expense"("monthlyBudgetId", "date");

-- CreateIndex
CREATE INDEX "Expense_monthlyBudgetId_sourceRef_idx" ON "Expense"("monthlyBudgetId", "sourceRef");
