import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Clock3, Mail, Phone, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { PageHero, SiteLayout } from "@/components/site/SiteLayout";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/rendez-vous")({
  head: () => ({
    meta: [
      { title: "Prendre rendez-vous | LIGHT TERRA GROUP SARL" },
      { name: "description", content: "Choisissez un créneau pour échanger avec l’équipe LIGHT TERRA GROUP SARL à Abidjan." },
      { property: "og:title", content: "Prendre rendez-vous — LIGHT TERRA GROUP" },
      { property: "og:description", content: "Réservez un créneau avec notre équipe." },
      { property: "og:url", content: "https://ltgroup-ci.com/rendez-vous" },
      { name: "robots", content: "index,follow" },
    ],
    links: [{ rel: "canonical", href: "https://ltgroup-ci.com/rendez-vous" }],
  }),
  component: AppointmentPage,
});

const field = "mt-1 w-full rounded-xl border border-border bg-white/90 px-3.5 py-3 text-sm outline-none transition focus:border-gold-deep focus:ring-2 focus:ring-gold/20";
const today = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
};

function AppointmentPage() {
  const bookingDb = supabase as any;
  const [date, setDate] = useState(today);
  const [slot, setSlot] = useState("");
  const [loading, setLoading] = useState(false);
  const { data: settings } = useQuery({
    queryKey: ["appointment-settings"],
    queryFn: async () => {
      const { data, error } = await bookingDb.from("appointment_settings").select("*").eq("id", true).single();
      if (error) throw error;
      return data;
    },
  });
  const maxDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + (settings?.max_days_ahead ?? 60));
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
  }, [settings?.max_days_ahead]);
  const { data: slots = [], isLoading: slotsLoading, refetch } = useQuery({
    queryKey: ["appointment-slots", date],
    enabled: Boolean(date),
    queryFn: async () => {
      const { data, error } = await bookingDb.rpc("get_available_appointment_slots", { p_date: date });
      if (error) throw error;
      return (data ?? []) as Array<{ starts_at: string; ends_at: string }>;
    },
  });

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!slot) { toast.error("Choisissez d’abord un créneau disponible."); return; }
    const form = event.currentTarget;
    const fd = new FormData(form);
    const value = (key: string) => String(fd.get(key) ?? "").trim();
    const selected = slots.find((item) => item.starts_at === slot);
    if (!selected) { toast.error("Ce créneau n’est plus disponible. Actualisez le calendrier."); void refetch(); return; }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("ltgroup-mail", {
        body: {
          action: "appointment_request",
          full_name: value("full_name"),
          email: value("email"),
          phone: value("phone"),
          company: value("company"),
          subject: value("subject") || "Rendez-vous",
          message: value("message"),
          starts_at: selected.starts_at,
          ends_at: selected.ends_at,
        },
      });
      if (error) throw error;
      if (!data?.ok) throw new Error(data?.message || "La demande n’a pas pu être envoyée.");
      form.reset();
      setSlot("");
      toast.success("Votre demande est enregistrée. Vous recevrez un e-mail de confirmation de réception.");
      void refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Une erreur est survenue. Réessayez.");
      void refetch();
    } finally {
      setLoading(false);
    }
  };

  return (
    <SiteLayout>
      <PageHero eyebrow="Agenda & rencontres" title="Prenons rendez-vous" description="Choisissez un créneau disponible pour échanger avec notre équipe sur votre projet. Votre demande sera confirmée par e-mail après validation." />
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[.9fr_1.1fr] lg:gap-8 lg:px-8 lg:py-12">
        <div className="relative overflow-hidden rounded-3xl bg-[#0b1f18] p-5 text-white shadow-elevated sm:p-7">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-gold/15 blur-3xl" />
          <p className="eyebrow text-gold">Un échange utile, au bon moment</p>
          <h2 className="mt-3 text-2xl leading-tight text-white sm:text-3xl">Parlons concrètement de votre projet.</h2>
          <p className="mt-3 max-w-md text-sm leading-7 text-white/70">Sélectionnez une date et un horaire. Notre équipe examine chaque demande et vous confirme le rendez-vous par e-mail.</p>
          <div className="mt-7 space-y-4">
            <div className="flex items-start gap-3"><CalendarDays className="mt-0.5 h-5 w-5 text-gold" /><div><p className="text-sm font-semibold">Calendrier actualisé</p><p className="text-xs text-white/60">Seuls les créneaux disponibles sont proposés.</p></div></div>
            <div className="flex items-start gap-3"><Mail className="mt-0.5 h-5 w-5 text-gold" /><div><p className="text-sm font-semibold">Suivi par e-mail</p><p className="text-xs text-white/60">Accusé de réception, confirmation et informations de suivi.</p></div></div>
            <div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 text-gold" /><div><p className="text-sm font-semibold">Validation par l’équipe</p><p className="text-xs text-white/60">Le créneau devient confirmé après acceptation.</p></div></div>
          </div>
          <div className="mt-8 border-t border-white/10 pt-5 text-xs text-white/60">Fuseau horaire : Abidjan (GMT)</div>
        </div>

        <div className="rounded-3xl border border-border/80 bg-white p-4 shadow-soft sm:p-6 lg:p-7">
          <div className="flex items-center justify-between gap-3">
            <div><p className="eyebrow">Réservation</p><h2 className="mt-1 text-xl font-semibold sm:text-2xl">Choisir un créneau</h2></div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800">En ligne</span>
          </div>
          <div className="mt-5">
            <label className="text-sm font-medium">Date souhaitée</label>
            <input type="date" value={date} min={today()} max={maxDate} onChange={(e) => { setDate(e.target.value); setSlot(""); }} className={field} />
          </div>
          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between"><label className="text-sm font-medium">Horaires disponibles</label><span className="text-xs text-muted-foreground">{slots.length} créneau(x)</span></div>
            {slotsLoading ? <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">Recherche des disponibilités…</p> : slots.length ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {slots.map((item) => {
                  const time = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Abidjan" }).format(new Date(item.starts_at));
                  return <button type="button" key={item.starts_at} onClick={() => setSlot(item.starts_at)} className={"rounded-xl border px-2 py-2.5 text-sm font-semibold transition " + (slot === item.starts_at ? "border-gold-deep bg-[#0b1f18] text-white shadow-md" : "border-border bg-muted/20 text-foreground hover:border-gold-deep hover:bg-gold/10")}>{time}</button>;
                })}
              </div>
            ) : <p className="rounded-xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">Aucun créneau disponible pour cette date. Essayez un autre jour.</p>}
          </div>

          <form onSubmit={onSubmit} className="mt-6 space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">Nom et prénoms *<input name="full_name" required minLength={2} maxLength={120} className={field} autoComplete="name" /></label>
              <label className="text-sm">Adresse e-mail *<input name="email" required type="email" className={field} autoComplete="email" /></label>
              <label className="text-sm">Téléphone *<input name="phone" required minLength={6} className={field} autoComplete="tel" /></label>
              <label className="text-sm">Entreprise (facultatif)<input name="company" maxLength={160} className={field} autoComplete="organization" /></label>
            </div>
            <label className="block text-sm">Objet du rendez-vous
              <select name="subject" className={field}><option value="Rendez-vous général">Rendez-vous général</option><option value="Projet foncier">Projet foncier</option><option value="Projet immobilier">Projet immobilier</option><option value="BTP et infrastructures">BTP et infrastructures</option><option value="Partenariat">Partenariat</option><option value="Autre demande">Autre demande</option></select>
            </label>
            <label className="block text-sm">Informations complémentaires (facultatif)<textarea name="message" rows={3} maxLength={2500} className={field} placeholder="Présentez brièvement votre besoin…" /></label>
            <div className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground"><Clock3 className="mr-1 inline h-4 w-4" />{slot ? "Créneau sélectionné : " + new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Abidjan" }).format(new Date(slot)) : "Sélectionnez un horaire avant de confirmer votre demande."}</div>
            <Button type="submit" variant="gold" size="lg" className="w-full" disabled={loading || !slot}>{loading ? "Enregistrement…" : "Demander ce rendez-vous"}</Button>
            <p className="text-center text-[11px] leading-5 text-muted-foreground">En envoyant cette demande, vous acceptez d’être recontacté au sujet de ce rendez-vous.</p>
          </form>
        </div>
      </section>
    </SiteLayout>
  );
}
