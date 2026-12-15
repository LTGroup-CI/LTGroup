import { createFileRoute, Link } from "@tanstack/react-router";
import { Mail, CalendarDays, Video, FileText, Cloud, ArrowUpRight, ShieldCheck, Users, BriefcaseBusiness, Sparkles } from "lucide-react";
import { CommShell } from "@/components/comm/CommShell";

export const Route = createFileRoute("/comm")({
  head: () => ({ meta: [{ title: "Vue d'ensemble — LTG_Comm" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: CommOverview,
});

const modules = [
  { title: "Messagerie", eyebrow: "COMMUNICATION", description: "Centralisez vos échanges, retrouvez vos conversations et gérez vos messages professionnels.", detail: "Ouvrir la messagerie", to: "/mail", icon: Mail, tone: "bg-[#e8f1e9] text-[#24583a]", glow: "group-hover:bg-[#dcebdd]" },
  { title: "Agenda", eyebrow: "ORGANISATION", description: "Coordonnez les rendez-vous, les réunions, les événements et les tâches de l'équipe.", detail: "Consulter l'agenda", to: "/agenda", icon: CalendarDays, tone: "bg-[#edf0fb] text-[#46598e]", glow: "group-hover:bg-[#e1e7fa]" },
  { title: "Visioconférence", eyebrow: "RÉUNIONS", description: "Retrouvez vos salles, échangez en direct et réunissez vos collaborateurs à distance.", detail: "Rejoindre une réunion", to: "/reunion", icon: Video, tone: "bg-[#f8eee5] text-[#94613b]", glow: "group-hover:bg-[#f3e3d5]" },
  { title: "Espace de travail", eyebrow: "PRODUCTIVITÉ", description: "Créez et retrouvez vos documents, feuilles de calcul et présentations d'équipe.", detail: "Accéder à l'espace", to: "/workspace", icon: FileText, tone: "bg-[#eaf2f8] text-[#416b8b]", glow: "group-hover:bg-[#dcebf5]" },
  { title: "Fichiers et dossiers", eyebrow: "STOCKAGE", description: "Organisez vos ressources, partagez vos fichiers et retrouvez vos dossiers importants.", detail: "Explorer les fichiers", to: "/drive", icon: Cloud, tone: "bg-[#f1ebf8] text-[#70518e]", glow: "group-hover:bg-[#e8def3]" },
];

function CommOverview() {
  return (
    <CommShell active="overview">
      <div className="relative isolate min-h-[calc(100dvh-106px)] overflow-hidden bg-[#f5f7f4] px-3 pb-8 pt-4 text-[#193126] sm:px-6 sm:pb-10 sm:pt-7">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[470px] bg-[radial-gradient(ellipse_at_50%_0%,rgba(207,222,204,.62),transparent_68%)]" />
        <div aria-hidden="true" className="pointer-events-none absolute left-[-130px] top-[380px] -z-10 h-72 w-72 rounded-full bg-[#dce9dd]/50 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute right-[-120px] top-[560px] -z-10 h-72 w-72 rounded-full bg-[#e9e2d1]/45 blur-3xl" />
        <div className="mx-auto w-full max-w-6xl">
          <section className="relative flex min-h-[300px] flex-col items-center justify-center overflow-hidden rounded-[24px] border border-[#315b43]/30 bg-[linear-gradient(135deg,#153a29_0%,#1d4a34_52%,#234d38_100%)] px-5 py-9 text-center text-white shadow-[0_20px_55px_rgba(23,59,43,.17)] sm:min-h-[340px] sm:rounded-[30px] sm:px-10 sm:py-12">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[.12] [background-image:linear-gradient(rgba(255,255,255,.16)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.16)_1px,transparent_1px)] [background-size:42px_42px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_78%)]" />
            <div aria-hidden="true" className="pointer-events-none absolute -left-20 -top-28 h-64 w-64 rounded-full border border-white/10 sm:h-80 sm:w-80" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -bottom-36 h-72 w-72 rounded-full border border-[#d9c38a]/20 sm:h-96 sm:w-96" />
            <div className="relative z-10 flex max-w-3xl flex-col items-center">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[.09] px-3.5 py-1.5 text-[9px] font-bold uppercase tracking-[.18em] text-[#eadbb5] shadow-sm backdrop-blur-md sm:text-[10px]">
                <Sparkles size={13} /> Votre environnement collaboratif
              </div>
              <h1 className="text-balance text-[27px] font-bold leading-[1.13] tracking-[-.035em] sm:text-4xl lg:text-[42px]">Bienvenue dans <span className="text-[#e3d09c]">LTG_Comm</span></h1>
              <p className="mx-auto mt-4 max-w-[620px] text-pretty text-[13px] leading-6 text-white/75 sm:text-[15px] sm:leading-7">La communication et la collaboration de LIGHT TERRA GROUP réunies dans un seul espace. Retrouvez vos outils essentiels et poursuivez votre travail en toute simplicité.</p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[.08] px-3 py-2 text-[10px] font-medium text-white/85 backdrop-blur"><ShieldCheck size={14} className="text-[#e3d09c]"/> Espace sécurisé</span>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[.08] px-3 py-2 text-[10px] font-medium text-white/85 backdrop-blur"><Users size={14} className="text-[#e3d09c]"/> Collaboration d'équipe</span>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[.08] px-3 py-2 text-[10px] font-medium text-white/85 backdrop-blur"><BriefcaseBusiness size={14} className="text-[#e3d09c]"/> Un espace, cinq outils</span>
              </div>
            </div>
            <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-1/2 h-px w-2/3 -translate-x-1/2 bg-gradient-to-r from-transparent via-[#e3d09c]/70 to-transparent" />
          </section>

          <section className="mt-7 sm:mt-9">
            <div className="mb-4 flex flex-col items-center text-center sm:mb-5">
              <p className="text-[9px] font-extrabold uppercase tracking-[.2em] text-[#9a8655]">Tout votre quotidien au même endroit</p>
              <h2 className="mt-1.5 text-xl font-bold tracking-tight text-[#1b3829] sm:text-[25px]">Vos espaces de travail</h2>
              <p className="mt-1.5 max-w-lg text-xs leading-5 text-[#78867c] sm:text-[13px]">Sélectionnez un module pour accéder directement à vos outils.</p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
              {modules.map((item, index) => {
                const Icon = item.icon;
                return (
                  <Link key={item.to} to={item.to} className="group relative flex min-h-[190px] min-w-0 flex-col overflow-hidden rounded-2xl border border-[#e0e8e1] bg-white p-4 shadow-[0_3px_14px_rgba(25,49,38,.035)] transition duration-300 hover:-translate-y-1 hover:border-[#c6d8c9] hover:shadow-[0_16px_32px_rgba(25,49,38,.09)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8ba98f] focus-visible:ring-offset-2 sm:min-h-[205px] sm:p-5">
                    <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-[#f4f7f3] transition duration-300 group-hover:scale-125 group-hover:bg-[#edf3ed]" />
                    <div className="relative flex items-start justify-between">
                      <span className={"grid h-11 w-11 place-items-center rounded-[14px] transition duration-300 group-hover:scale-105 " + item.tone}><Icon size={20} strokeWidth={1.9}/></span>
                      <span className="grid h-8 w-8 place-items-center rounded-full border border-[#edf1ed] bg-white text-[#9aa79d] transition duration-300 group-hover:border-[#d6e3d7] group-hover:bg-[#edf4ee] group-hover:text-[#315b40]"><ArrowUpRight size={16}/></span>
                    </div>
                    <div className="relative mt-5">
                      <p className="text-[8px] font-extrabold tracking-[.18em] text-[#9aa69d]">{item.eyebrow}</p>
                      <h3 className="mt-1 text-[15px] font-bold tracking-tight text-[#203b2c] sm:text-base">{item.title}</h3>
                      <p className="mt-1.5 max-w-[390px] text-[11px] leading-[1.65] text-[#77847b] sm:text-xs">{item.description}</p>
                    </div>
                    <div className="relative mt-auto flex items-center justify-between pt-4">
                      <span className="text-[10px] font-bold text-[#315b40] sm:text-[11px]">{item.detail}</span>
                      <span className="h-px w-8 bg-[#d9e4da] transition-all duration-300 group-hover:w-14 group-hover:bg-[#9db7a0]"/>
                    </div>
                    <span className="absolute bottom-0 left-0 h-[2px] w-0 bg-[#b69a58] transition-all duration-300 group-hover:w-full"/>
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="mt-6 flex flex-col items-center justify-between gap-3 rounded-2xl border border-[#e1e9e2] bg-white/85 p-4 text-center shadow-[0_3px_14px_rgba(25,49,38,.025)] backdrop-blur sm:mt-7 sm:flex-row sm:px-5 sm:text-left">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#edf3ed] text-[#315b40]"><BriefcaseBusiness size={18}/></span>
              <div><p className="text-xs font-bold text-[#294332]">Votre travail, sans rupture</p><p className="mt-0.5 text-[10px] leading-4 text-[#7a887e] sm:text-[11px]">Passez d'un outil à l'autre tout en restant dans LTG_Comm.</p></div>
            </div>
            <Link to="/mail" className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1d5034] px-5 text-[11px] font-bold text-white shadow-sm transition hover:bg-[#143d27] hover:shadow-md sm:w-auto">Accéder à ma messagerie <ArrowUpRight size={14}/></Link>
          </section>
          <p className="mt-6 text-center text-[9px] tracking-wide text-[#9aa69d]">© {new Date().getFullYear()} LIGHT TERRA GROUP SARL <span className="mx-1.5 text-[#c2cbc3]">•</span> LTG_Comm</p>
        </div>
      </div>
    </CommShell>
  );
}
