import { oc } from "@orpc/contract";
import {
  BudgetOverviewDtoSchema,
  UpdateBudgetLimitInputSchema,
  UpdateCategoryLimitInputSchema,
} from "./schemas.js";

export const budgetsContract = {
  getOverview: oc
    .route({ method: "GET", path: "/budget", summary: "Get monthly budget overview", tags: ["Budget"] })
    .output(BudgetOverviewDtoSchema),

  setMonthlyLimit: oc
    .route({ method: "PATCH", path: "/budget/limit", summary: "Update total monthly limit", tags: ["Budget"] })
    .input(UpdateBudgetLimitInputSchema)
    .output(BudgetOverviewDtoSchema),

  setCategoryLimit: oc
    .route({
      method: "PATCH",
      path: "/budget/categories/{category}",
      summary: "Update category budget limit",
      tags: ["Budget"],
    })
    .input(UpdateCategoryLimitInputSchema)
    .output(BudgetOverviewDtoSchema),
};
