import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Clock3, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { SiteLayout } from "@/components/site/SiteLayout";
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

const field = "mt-1 w-full min-w-0 rounded-lg border border-white/15 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-gold-deep focus:ring-2 focus:ring-gold/20";
const today = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
};

function AppointmentPage() {
  const [date, setDate] = useState(today);
  const [slot, setSlot] = useState("");
  const [loading, setLoading] = useState(false);
  const { data: settings } = useQuery({
    queryKey: ["appointment-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("appointment_settings").select("*").eq("id", true).single();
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
      const { data, error } = await supabase.rpc("get_available_appointment_slots", { p_date: date });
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
      if (data?.teamNotified && data?.visitorConfirmationSent) {
        toast.success("Votre demande est enregistrée. L’équipe a été avertie et votre confirmation e-mail a été envoyée.");
      } else {
        toast.error(data?.message || "Demande enregistrée, mais l'envoi d'au moins une notification e-mail a échoué.");
      }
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
      <main className="mx-auto w-full max-w-6xl px-2 pb-4 pt-3 sm:px-4 lg:px-6 lg:pt-4">
        <header className="mb-3 flex flex-wrap items-end justify-between gap-2 border-b border-border/70 pb-2">
          <div className="min-w-0">
            <p className="eyebrow">Agenda & rencontres</p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">Prenons rendez-vous</h1>
            <p className="mt-1 max-w-2xl text-xs leading-4 text-muted-foreground">Choisissez un créneau pour échanger avec notre équipe. Votre rendez-vous sera confirmé après validation.</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Réservation en ligne</span>
        </header>
        <div className="grid min-w-0 gap-2 lg:grid-cols-[.82fr_1.18fr]">
          <section className="min-w-0 overflow-hidden rounded-xl bg-[#0b1f18] p-3 text-white shadow-elevated sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <div><p className="text-[10px] font-semibold uppercase tracking-[.16em] text-gold">01 · Disponibilités</p><h2 className="mt-1 text-lg font-semibold text-white">Choisir une date et une heure</h2></div>
              <CalendarDays className="h-5 w-5 shrink-0 text-gold" />
            </div>
            <label className="mt-4 block text-xs font-medium text-white/75">Date souhaitée
              <input type="date" value={date} min={today()} max={maxDate} onChange={(e) => { setDate(e.target.value); setSlot(""); }} className="mt-1.5 w-full rounded-lg border border-white/15 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-gold/30" />
            </label>
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between gap-2"><label className="text-xs font-semibold text-white/90">Créneaux disponibles</label><span className="text-[11px] text-white/55">{slots.length} disponible(s)</span></div>
              {slotsLoading ? <p className="rounded-lg bg-white/10 p-3 text-xs text-white/70">Recherche des disponibilités…</p> : slots.length ? (
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                  {slots.map((item) => {
                    const time = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Abidjan" }).format(new Date(item.starts_at));
                    return <button type="button" key={item.starts_at} onClick={() => setSlot(item.starts_at)} className={"min-h-9 rounded-lg border px-2 py-2 text-xs font-semibold transition " + (slot === item.starts_at ? "border-gold bg-gold text-[#102019] shadow-md" : "border-white/15 bg-white/5 text-white hover:border-gold/70 hover:bg-white/10")}>{time}</button>;
                  })}
                </div>
              ) : <p className="rounded-lg border border-dashed border-white/20 bg-white/5 p-3 text-xs leading-5 text-white/65">Aucun créneau disponible ce jour. Choisissez une autre date.</p>}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/10 pt-3 text-[11px] text-white/60">
              <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5 text-gold" /> Abidjan · GMT</span>
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-gold" /> Validation par l’équipe</span>
            </div>
          </section>
          <section className="min-w-0 rounded-xl border border-border/80 bg-white p-3 shadow-soft sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-border/70 pb-3">
              <div><p className="text-[10px] font-semibold uppercase tracking-[.16em] text-gold-deep">02 · Vos coordonnées</p><h2 className="mt-1 text-lg font-semibold">Informations du rendez-vous</h2></div>
              <Mail className="h-5 w-5 shrink-0 text-gold-deep" />
            </div>
            <form onSubmit={onSubmit} className="space-y-3">
              <div className="grid min-w-0 gap-x-3 gap-y-2.5 sm:grid-cols-2">
                <label className="min-w-0 text-xs font-medium">Nom et prénoms *<input name="full_name" required minLength={2} maxLength={120} className={field} autoComplete="name" /></label>
                <label className="min-w-0 text-xs font-medium">Adresse e-mail *<input name="email" required type="email" className={field} autoComplete="email" /></label>
                <label className="min-w-0 text-xs font-medium">Téléphone *<input name="phone" required minLength={6} className={field} autoComplete="tel" /></label>
                <label className="min-w-0 text-xs font-medium">Entreprise <span className="font-normal text-muted-foreground">(facultatif)</span><input name="company" maxLength={160} className={field} autoComplete="organization" /></label>
              </div>
              <label className="block text-xs font-medium">Objet du rendez-vous
                <select name="subject" className={field}><option value="Rendez-vous général">Rendez-vous général</option><option value="Projet foncier">Projet foncier</option><option value="Projet immobilier">Projet immobilier</option><option value="BTP et infrastructures">BTP et infrastructures</option><option value="Partenariat">Partenariat</option><option value="Autre demande">Autre demande</option></select>
              </label>
              <label className="block text-xs font-medium">Informations complémentaires <span className="font-normal text-muted-foreground">(facultatif)</span><textarea name="message" rows={2} maxLength={2500} className={field + " resize-y"} placeholder="Précisez brièvement votre besoin…" /></label>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/60 px-3 py-2 text-[11px] text-muted-foreground">
                <span className="font-semibold text-foreground">Créneau choisi</span>
                <span className="min-w-0 text-right">{slot ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Abidjan" }).format(new Date(slot)) : "Sélectionnez une heure"}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="max-w-md text-[10px] leading-4 text-muted-foreground">En envoyant cette demande, vous acceptez d’être recontacté au sujet de ce rendez-vous.</p>
                <Button type="submit" variant="gold" size="lg" className="w-full sm:w-auto" disabled={loading || !slot}>{loading ? "Enregistrement…" : "Demander le rendez-vous"}</Button>
              </div>
            </form>
          </section>
        </div>
      </main>
    </SiteLayout>
  );
}
