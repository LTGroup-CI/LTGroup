import heroBtp from "@/assets/hero-btp.jpg";
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { PageHero, SiteLayout } from "@/components/site/SiteLayout";
import { ServicesGrid } from "@/components/site/ServicesGrid";
import { SERVICES } from "@/content/services";
import { Button } from "@/components/ui/button";
import { submitRequest } from "@/lib/requests.functions";

const title = "Services & demande de devis | BTP, terrains, immobilier — LT GROUP";
const description =
  "Demandez un devis à LIGHT TERRA GROUP SARL en Côte d’Ivoire : vente et aménagement de terrains, lotissement, BTP & VRD, construction, hydraulique, électrification et topographie.";

export const Route = createFileRoute("/services")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://ltgroup-ci.com/services" },
      { property: "og:image", content: "https://ltgroup-ci.com/media/og-light-terra.jpg" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: "https://ltgroup-ci.com/media/og-light-terra.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: `https://ltgroup-ci.com${"/services"}` }],
  }),
  component: Page,
});

const PROJECT_TYPES = [...SERVICES.map((s) => `${s.n} — ${s.title}`), "Vente de terrains", "Autre"];

const BUDGETS = [
  "Moins de 5 000 000 FCFA",
  "5 à 20 millions FCFA",
  "20 à 50 millions FCFA",
  "50 à 200 millions FCFA",
  "Plus de 200 millions FCFA",
  "À définir ensemble",
];

const field =
  "mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-ring";

function Page() {
  const send = useServerFn(submitRequest);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [emailResult, setEmailResult] = useState<{ teamNotified: boolean; confirmationSent: boolean } | null>(null);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const value = (k: string) => String(fd.get(k) ?? "").trim();
    setLoading(true);
    try {
      const res = await send({
        data: {
          request_type: "devis" as const,
          full_name: value("full_name"),
          email: value("email"),
          phone: value("phone"),
          company: value("company"),
          subject: "Demande de devis",
          project_type: value("project_type"),
          budget_range: value("budget_range"),
          desired_date: value("desired_date"),
          message: value("message"),
        },
      });
      if (res.ok) {
        setDone(true);
        setEmailResult({ teamNotified: res.teamNotified, confirmationSent: res.confirmationSent });
        form.reset();
        if (res.teamNotified && res.confirmationSent) toast.success(res.message);
        else toast.error("Demande enregistrée, mais au moins un e-mail n’a pas été envoyé. Consultez le message de suivi.");
      } else {
        toast.error(res.message);
      }
    } catch {
      toast.error("Merci de vérifier les champs et de réessayer.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SiteLayout>
      <PageHero eyebrow="Nos services" title="Nos 10 services" description="Des études à la remise des clés : LIGHT TERRA GROUP SARL réunit toutes les expertises foncières, techniques et immobilières dont votre projet a besoin." image={heroBtp} />

      <section className="mx-auto max-w-7xl px-5 py-7 lg:px-8">
        <ServicesGrid detailed />
      </section>

      <section className="mx-auto grid max-w-7xl gap-6 px-5 py-7 lg:grid-cols-[0.85fr_1.15fr] lg:px-8 lg:py-8 border-t border-border">
        <div className="min-w-0">
          <p className="eyebrow">Devis gratuit</p>
          <h2 className="mt-2 text-xl lg:text-2xl">Demandez votre devis</h2>
          <hr className="gold-rule mt-4 w-16" />
          <p className="mt-4 text-justify text-sm leading-snug text-muted-foreground">
            Décrivez votre projet en quelques lignes. Nos équipes l'étudient et vous répondent rapidement avec une proposition adaptée à votre besoin, votre budget et vos délais.
          </p>
          <p className="mt-3 text-justify text-sm leading-snug text-muted-foreground">
            <strong className="text-foreground">Vente de terrains :</strong> terrains vérifiés à la vente, accompagnement des acquéreurs et commercialisation pour les propriétaires.
          </p>
        </div>

        <div id="devis" className="scroll-mt-28 rounded-xl border border-border/80 bg-card p-4 shadow-soft sm:p-5">
          {done ? (
            <div className="rounded-md border border-gold/40 bg-muted p-6">
              <h3 className="font-display text-xl">Demande envoyée</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {emailResult?.teamNotified
                  ? "Votre demande a bien été transmise à nos équipes."
                  : "Votre demande a été enregistrée, mais la notification e-mail à l’équipe a échoué. Elle n’a donc pas été confirmée comme reçue par nos équipes."}
                {emailResult?.confirmationSent
                  ? " Un e-mail de confirmation vous a également été envoyé."
                  : " L’e-mail de confirmation au demandeur n’a pas été envoyé."}
              </p>
              <Button className="mt-5" variant="gold" onClick={() => { setDone(false); setEmailResult(null); }}>
                Envoyer une autre demande
              </Button>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm">
                  Nom et prénoms *
                  <input name="full_name" required minLength={2} maxLength={120} className={field} />
                </label>
                <label className="text-sm">
                  E-mail *
                  <input name="email" type="email" required className={field} />
                </label>
                <label className="text-sm">
                  Téléphone
                  <input name="phone" className={field} />
                </label>
                <label className="text-sm">
                  Entreprise / structure
                  <input name="company" className={field} />
                </label>
                <label className="text-sm">
                  Type de projet *
                  <select name="project_type" required className={field} defaultValue="">
                    <option value="" disabled>
                      Choisir…
                    </option>
                    {PROJECT_TYPES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm">
                  Budget estimé
                  <select name="budget_range" className={field} defaultValue="">
                    <option value="">Non précisé</option>
                    {BUDGETS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm sm:col-span-2">
                  Date souhaitée de démarrage
                  <input name="desired_date" type="date" className={field} />
                </label>
              </div>
              <label className="block text-sm">
                Décrivez votre projet *
                <textarea name="message" required minLength={5} maxLength={5000} rows={4} className={field} />
              </label>
              <Button type="submit" variant="gold" size="lg" disabled={loading} className="w-full">
                {loading ? "Envoi en cours…" : "Envoyer ma demande de devis"}
              </Button>
              <p className="text-xs text-muted-foreground">
                Vos informations sont utilisées uniquement pour traiter votre demande.
              </p>
            </form>
          )}
        </div>
      </section>
    </SiteLayout>
  );
}
