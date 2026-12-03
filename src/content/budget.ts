/** Prix des terrains de 500 m² dans le Grand Abidjan (FCFA), donnés par LT GROUP. */
export const PLOT_SIZE_M2 = 500;
export const PLOT_MIN_FCFA = 750_000;
export const PLOT_MAX_FCFA = 10_000_000;

export type BudgetResult = "below" | "within" | "all";

export function budgetFit(budget: number): BudgetResult {
  if (budget < PLOT_MIN_FCFA) return "below";
  if (budget >= PLOT_MAX_FCFA) return "all";
  return "within";
}

export const fcfa = (n: number) => new Intl.NumberFormat("fr-FR").format(n).replace(/\u202f|\u00a0/g, " ") + " FCFA";
