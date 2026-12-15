import { createFileRoute, Link } from "@tanstack/react-router";
import { CommShell } from "@/components/comm/CommShell";
import { Mail, CalendarDays, Video, FileText, Cloud, ArrowUpRight, ShieldCheck, Users, BriefcaseBusiness } from "lucide-react";

export const Route = createFileRoute("/comm")({
  head: () => ({ meta: [{ title: "Vue d'ensemble — LTG_Comm" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: CommOverview,
});

const modules = [
  { title: "Messagerie", description: "Échanges professionnels, boîte de réception, messages envoyés et brouillons.", detail: "Consulter les messages", to: "/mail", icon: Mail, tone: "bg-[#eaf1eb] text-[#24583a]" },
  { title: "Agenda", description: "Calendrier d'équipe, rendez-vous, événements et tâches.", detail: "Ouvrir l'agenda", to: "/agenda", icon: CalendarDays, tone: "bg-[#eef1fa] text-[#43558c]" },
  { title: "Visioconférence", description: "Créer une salle, inviter des participants et rejoindre une réunion.", detail: "Accéder aux réunions", to: "/reunion", icon: Video, tone: "bg-[#f8efe7] text-[#95633a]" },
  { title: "Espace de travail", description: "Créer et modifier des documents, feuilles de calcul et présentations.", detail: "Ouvrir l'espace", to: "/workspace", icon: FileText, tone: "bg-[#edf3f8] text-[#416b8b]" },
  { title: "Fichiers et dossiers", description: "Retrouver, organiser et partager les fichiers de l'équipe.", detail: "Explorer les fichiers", to: "/drive", icon: Cloud, tone: "bg-[#f2eef8] text-[#70518e]" },
];

function CommOverview() {
  return (
    <CommShell active="overview">
      <div className="min-h-[calc(100dvh-106px)] bg-[#f4f6f3] px-3 py-5 text-[#193126] sm:px-6 sm:py-7">
        <div className="mx-auto max-w-6xl">
          <section className="relative overflow-hidden rounded-2xl bg-[#173b2b] px-5 py-6 text-white shadow-[0_12px_32px_rgba(23,59,43,.12)] sm:px-8 sm:py-8">
            <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full border border-white/10" />
            <div className="pointer-events-none absolute -right-2 -top-12 h-44 w-44 rounded-full border border-[#d9c38a]/20" />
            <div className="relative max-w-2xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[.16em] text-[#e4d4a7]"><ShieldCheck size={13}/> Espace collaboratif sécurisé</div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Bienvenue dans LTG_Comm</h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-white/75">Votre environnement de communication et de collaboration LIGHT TERRA GROUP. Retrouvez vos outils et reprenez vos activités depuis un seul espace.</p>
            </div>
          </section>

          <section className="mt-7">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#8a978e]">Votre environnement</p><h2 className="mt-1 text-lg font-bold text-[#1b3829]">Accès aux modules</h2></div>
              <span className="hidden items-center gap-1.5 text-[11px] text-[#718076] sm:flex"><Users size={14}/> Collaboration d'équipe</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {modules.map((item) => {
                const Icon = item.icon;
                return <Link key={item.to} to={item.to} className="group flex min-h-[174px] flex-col rounded-xl border border-[#e0e8e1] bg-white p-4 shadow-[0_2px_8px_rgba(25,49,38,.035)] transition duration-200 hover:-translate-y-0.5 hover:border-[#c7d8ca] hover:shadow-[0_10px_24px_rgba(25,49,38,.08)]">
                  <div className="flex items-start justify-between"><span className={"grid h-10 w-10 place-items-center rounded-xl " + item.tone}><Icon size={19}/></span><ArrowUpRight size={16} className="text-[#a2aea5] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#315b40]"/></div>
                  <h3 className="mt-4 text-sm font-bold text-[#203b2c]">{item.title}</h3>
                  <p className="mt-1 text-xs leading-5 text-[#748178]">{item.description}</p>
                  <span className="mt-auto pt-3 text-[11px] font-semibold text-[#315b40]">{item.detail} <span aria-hidden="true">→</span></span>
                </Link>;
              })}
            </div>
          </section>

          <section className="mt-6 flex flex-col gap-3 rounded-xl border border-[#e0e8e1] bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex items-center gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#f1f4ef] text-[#52705a]"><BriefcaseBusiness size={17}/></span><div><p className="text-xs font-bold text-[#294332]">Un espace, cinq outils complémentaires</p><p className="mt-0.5 text-[11px] text-[#7a887e]">Passez d'un module à l'autre sans quitter LTG_Comm.</p></div></div>
            <Link to="/mail" className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-[#1d5034] px-4 text-xs font-semibold text-white transition hover:bg-[#143d27]">Accéder à ma messagerie</Link>
          </section>
          <p className="mt-5 text-center text-[10px] text-[#98a39b]">© {new Date().getFullYear()} LIGHT TERRA GROUP SARL · LTG_Comm</p>
        </div>
      </div>
    </CommShell>
  );
}
