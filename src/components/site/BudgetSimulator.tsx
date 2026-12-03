import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Calculator } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PLOT_MAX_FCFA, PLOT_MIN_FCFA, PLOT_SIZE_M2, budgetFit, fcfa } from "@/content/budget";

export function BudgetSimulator() {
  const [budget, setBudget] = useState(3_000_000);
  const fit = budgetFit(budget);
  const text =
    fit === "below"
      ? `Nos terrains de ${PLOT_SIZE_M2} m² commencent à ${fcfa(PLOT_MIN_FCFA)}. Parlons ensemble d'un paiement échelonné.`
      : fit === "all"
        ? `Votre budget donne accès à l'ensemble de nos terrains de ${PLOT_SIZE_M2} m² dans le Grand Abidjan.`
        : `Votre budget permet d'acquérir un terrain de ${PLOT_SIZE_M2} m² dans le Grand Abidjan. Nous vous proposons les sites adaptés.`;
  return (
    <section className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-20">
      <div className="grid gap-8 rounded-2xl border border-gold/30 bg-card p-6 shadow-elevated sm:p-10 lg:grid-cols-[1fr_1.2fr] lg:items-center">
        <div>
          <p className="eyebrow">Simulateur</p>
          <h2 className="mt-2 text-3xl">Quel terrain pour mon budget ?</h2>
          <p className="mt-4 text-sm leading-7 text-muted-foreground">
            Terrains de {PLOT_SIZE_M2} m² dans le Grand Abidjan : de {fcfa(PLOT_MIN_FCFA)} à {fcfa(PLOT_MAX_FCFA)}.
          </p>
        </div>
        <div>
          <label htmlFor="budget" className="flex items-center gap-2 text-sm font-semibold">
            <Calculator className="h-4 w-4 text-gold-deep" /> Mon budget
          </label>
          <p className="mt-2 font-display text-3xl text-gold-deep" aria-live="polite">{fcfa(budget)}</p>
          <input id="budget" type="range" min={250_000} max={15_000_000} step={250_000} value={budget}
            onChange={(e) => setBudget(Number(e.target.value))} className="mt-4 w-full accent-[var(--gold)]" />
          <p className="mt-5 rounded-lg bg-accent p-4 text-sm leading-7">{text}</p>
          <Button asChild variant="gold" className="mt-5"><Link to="/contact">Recevoir les terrains disponibles</Link></Button>
        </div>
      </div>
    </section>
  );
}
