import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, Check, Copy, ExternalLink, HelpCircle, Mail, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/mail")({
  head: () => ({ meta: [
    { title: "Messagerie professionnelle — LT GROUP" },
    { name: "description", content: "Accès aux boîtes e-mail professionnelles de LIGHT TERRA GROUP." },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: MailPortal,
});

const WEBMAIL = "https://webmail.ltgroup-ci.com";
const FALLBACK = "https://ltgroup-ci.com:2096";
const BOXES = [
  { email: "contact@ltgroup-ci.com", label: "Contact", detail: "Correspondance générale" },
  { email: "dev@ltgroup-ci.com", label: "Technique", detail: "Développement et assistance" },
  { email: "francis.bouma@ltgroup-ci.com", label: "Équipe", detail: "Boîte professionnelle" },
  { email: "raissa.amon@ltgroup-ci.com", label: "Équipe", detail: "Boîte professionnelle" },
];

function MailPortal() {
  const [copied, setCopied] = useState("");
  const copy = async (value: string) => {
    try { await navigator.clipboard.writeText(value); setCopied(value); window.setTimeout(() => setCopied(""), 1600); } catch { setCopied(""); }
  };
  return (
    <main className="min-h-dvh bg-[#f3f6f3] px-3 py-5 text-[#173126] sm:px-6 sm:py-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-5 flex items-center justify-between gap-3">
          <a href="/" className="flex items-center gap-2 text-sm font-bold tracking-wide"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#123526] text-white"><Mail className="h-4 w-4" /></span>LT GROUP <span className="hidden text-xs font-normal text-slate-500 sm:inline">/ Messagerie</span></a>
          <a href="/admin" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:border-emerald-700">Administration</a>
        </header>
        <section className="relative overflow-hidden rounded-2xl bg-[#102b20] p-5 text-white shadow-xl sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border border-white/10" />
          <div className="relative max-w-2xl">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.22em] text-[#d8b85f]">Espace de travail</p>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Messagerie professionnelle</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-white/70">Retrouvez les accès aux boîtes e-mail LT GROUP dans un espace unique. La connexion et la gestion des messages sont assurées par le webmail sécurisé de l’hébergeur.</p>
            <a href={WEBMAIL} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#d8b85f] px-5 py-2.5 text-sm font-semibold text-[#14251d] transition hover:-translate-y-0.5 hover:bg-[#e8ca7b] focus:outline-none focus:ring-2 focus:ring-white/70">Ouvrir le webmail <ArrowUpRight className="h-4 w-4" /></a>
            <p className="mt-2 text-[11px] text-white/55">Accès sécurisé · Identifiants propres à chaque boîte</p>
          </div>
        </section>
        <section className="mt-5 grid gap-4 lg:grid-cols-[1.3fr_.7fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="text-sm font-semibold">Boîtes professionnelles</h2><p className="mt-0.5 text-xs text-slate-500">Copiez une adresse puis utilisez-la à la connexion.</p></div><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-800">{BOXES.length} adresses</span></div>
            <div className="grid gap-2 sm:grid-cols-2">
              {BOXES.map((box) => <article key={box.email} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3 transition hover:border-emerald-200">
                <div className="min-w-0"><p className="text-[11px] font-semibold text-emerald-900">{box.label}</p><p className="truncate text-xs font-medium text-slate-800" title={box.email}>{box.email}</p><p className="truncate text-[10px] text-slate-500">{box.detail}</p></div>
                <button type="button" onClick={() => void copy(box.email)} title="Copier l’adresse" aria-label={"Copier " + box.email} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-emerald-800">{copied === box.email ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}</button>
              </article>)}
            </div>
          </div>
          <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-700" /><h2 className="text-sm font-semibold">Connexion protégée</h2></div>
            <p className="mt-2 text-xs leading-5 text-slate-600">Sur la page webmail, saisissez l’adresse complète et le mot de passe de cette boîte e-mail.</p>
            <div className="mt-3 rounded-lg bg-amber-50 p-3 text-[11px] leading-5 text-amber-900">Pour votre sécurité, le mot de passe n’est jamais demandé ni enregistré sur le site LT GROUP.</div>
            <a href={FALLBACK} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 underline-offset-4 hover:underline">Accès alternatif (port 2096) <ExternalLink className="h-3.5 w-3.5" /></a>
          </aside>
        </section>
        <section className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5"><HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" /><div><p className="text-xs font-semibold">Le webmail ne s’ouvre pas ?</p><p className="mt-1 text-[11px] leading-5 text-slate-500">Le sous-domaine webmail et son certificat SSL doivent être activés par TPEcloud. Essayez l’accès alternatif ou contactez leur support.</p></div></div>
          <a href="/" className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-slate-600 hover:text-emerald-800">Retour au site <ArrowUpRight className="h-3.5 w-3.5" /></a>
        </section>
        <footer className="py-5 text-center text-[10px] text-slate-400">© {new Date().getFullYear()} LIGHT TERRA GROUP SARL · Messagerie professionnelle</footer>
      </div>
    </main>
  );
}
