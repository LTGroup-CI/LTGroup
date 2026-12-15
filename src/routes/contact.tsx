import heroEnergie from "@/assets/hero-energie.jpg";
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { toast } from "sonner";

import { PageHero, SiteLayout } from "@/components/site/SiteLayout";
import { Button } from "@/components/ui/button";
import { WHATSAPP_NUMBERS } from "@/lib/media";
import { submitRequest } from "@/lib/requests.functions";
import { OfficeMap } from "@/components/site/OfficeMap";

const title = "Contact LIGHT TERRA GROUP SARL | Abidjan, Côte d’Ivoire";
const description =
  "Contactez LIGHT TERRA GROUP SARL à Abidjan, Cocody Akouédo, pour vos projets fonciers, immobiliers, BTP, VRD et infrastructures en Côte d’Ivoire.";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://ltgroup-ci.com/contact" },
      { property: "og:image", content: "https://ltgroup-ci.com/media/og-light-terra.jpg" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: "https://ltgroup-ci.com/media/og-light-terra.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: `https://ltgroup-ci.com${"/contact"}` }],
  }),
  component: Page,
});

const field =
  "mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-ring";

function Page() {
  const send = useServerFn(submitRequest);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const value = (k: string) => String(fd.get(k) ?? "").trim();
    setLoading(true);
    try {
      const res = await send({
        data: {
          request_type: "contact" as const,
          full_name: value("full_name"),
          email: value("email"),
          phone: value("phone"),
          company: "",
          subject: value("subject"),
          project_type: "",
          budget_range: "",
          desired_date: "",
          message: value("message"),
        },
      });
      if (res.ok) {
        form.reset();
        if (res.teamNotified && res.confirmationSent) {
          toast.success(res.message);
        } else {
          toast.error(res.message);
        }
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
      <PageHero eyebrow="Contact" title="Nous contacter" description={description} image={heroEnergie} />

      <section className="mx-auto grid max-w-7xl gap-6 px-5 py-7 lg:grid-cols-[0.9fr_1.1fr] lg:px-8 lg:py-8">
        <div>
          <h2 className="text-xl">Nous trouver</h2>
          <hr className="gold-rule mt-4 w-16" />
          <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
            <li className="flex flex-wrap items-start gap-x-2 gap-y-2">
              <Phone className="mt-0.5 h-5 w-5 shrink-0 text-gold-deep" />
              <a href="tel:+2250749224722" className="hover:text-foreground">
                (+225) 07 49 22 47 22
              </a>
              <span className="mx-1">/</span>
              <a href="tel:+2250707741484" className="hover:text-foreground">07 07 74 14 84</a>
              <span className="mx-1">/</span>
              <a href="tel:+2252722422627" className="hover:text-foreground">Fixe : 27 22 42 26 27</a>
            </li>
            {WHATSAPP_NUMBERS.map((w) => (
              <li key={w.link} className="flex gap-3">
                <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-gold-deep" />
                <a
                  href={`https://wa.me/${w.link}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="hover:text-foreground"
                >
                  {w.label} : {w.display}
                </a>
              </li>
            ))}
            <li className="flex gap-3">
              <Mail className="mt-0.5 h-5 w-5 shrink-0 text-gold-deep" />
              <a href="mailto:contact@ltgroup-ci.com" className="hover:text-foreground">
                contact@ltgroup-ci.com
              </a>
            </li>
            <li className="flex gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-gold-deep" />
              <span>
                Siège social : Cocody Akouédo Extension Sud-Est, Lot 640, Îlot 60, 01 BP 2259 Abidjan 01
              </span>
            </li>
          </ul>

          <div className="mt-5">
            <OfficeMap />
          </div>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-soft sm:p-5">
          <h2 className="text-xl">Écrivez-nous</h2>
          <hr className="gold-rule mt-4 w-16" />
          <form onSubmit={onSubmit} className="mt-4 space-y-3">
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
                Objet
                <input name="subject" maxLength={200} className={field} />
              </label>
            </div>
            <label className="block text-sm">
              Message *
              <textarea name="message" required minLength={5} maxLength={5000} rows={4} className={field} />
            </label>
            <Button type="submit" variant="gold" size="lg" disabled={loading} className="w-full">
              {loading ? "Envoi en cours…" : "Envoyer le message"}
            </Button>
          </form>
        </div>
      </section>
    </SiteLayout>
  );
}
