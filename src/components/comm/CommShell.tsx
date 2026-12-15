import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, CalendarDays, Cloud, FileText, LayoutDashboard, Mail, Search, Settings, Video } from "lucide-react";

type CommModule = "overview" | "mail" | "agenda" | "reunion" | "workspace" | "drive";
const items = [
  { id: "mail" as const, label: "Messagerie", short: "Mail", to: "/mail", icon: Mail },
  { id: "agenda" as const, label: "Agenda", short: "Agenda", to: "/agenda", icon: CalendarDays },
  { id: "reunion" as const, label: "Visioconférence", short: "Visio", to: "/reunion", icon: Video },
  { id: "workspace" as const, label: "Espace de travail", short: "Workspace", to: "/workspace", icon: FileText },
  { id: "drive" as const, label: "Fichiers et dossiers", short: "Drive", to: "/drive", icon: Cloud },
] as const;

export function CommShell({ active, children }: { active: CommModule; children: ReactNode }) {
  return (
    <div className="ltg-comm-shell flex min-h-dvh flex-col bg-[#f4f6f3] text-[#172b21]">
      <header className="sticky top-0 z-[60] shrink-0 border-b border-[#dce5dd] bg-white/95 shadow-[0_1px_8px_rgba(20,50,32,.05)] backdrop-blur-xl">
        <div className="flex h-[58px] items-center gap-3 px-3 sm:px-5">
          <Link to="/mail" className="flex shrink-0 items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#173b2b] text-[11px] font-black tracking-tight text-[#d9c38a] shadow-sm">LTG</span>
            <span className="hidden min-w-0 sm:block"><span className="block text-[13px] font-extrabold tracking-[.12em] text-[#173b2b]">LTG_COMM</span><span className="block text-[9px] font-medium tracking-[.12em] text-[#829087]">LIGHT TERRA GROUP</span></span>
          </Link>
          <div className="mx-1 hidden h-7 w-px bg-[#e5ebe6] md:block"/>
          <div className="hidden min-w-0 flex-1 items-center gap-2 rounded-xl border border-[#e5ebe6] bg-[#f7f9f7] px-3 text-[#87948a] lg:flex lg:max-w-sm"><Search size={15}/><span className="truncate text-[11px]">Rechercher dans LTG_Comm…</span></div>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <button type="button" aria-label="Notifications" className="relative grid h-9 w-9 place-items-center rounded-xl text-[#607267] hover:bg-[#edf3ee]"><Bell size={17}/></button>
            <button type="button" aria-label="Paramètres" className="grid h-9 w-9 place-items-center rounded-xl text-[#607267] hover:bg-[#edf3ee]"><Settings size={17}/></button>
            <span className="ml-1 grid h-8 w-8 place-items-center rounded-full border border-[#dce5dd] bg-[#eaf0eb] text-[10px] font-bold text-[#315b40]">LT</span>
          </div>
        </div>
        <nav aria-label="Navigation de l'espace collaboratif" className="min-h-[48px] overflow-x-auto border-t border-[#edf1ed] px-2 py-1.5 sm:px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="mx-auto flex w-max min-w-max items-center justify-center gap-1">
            <Link to="/comm" aria-current={active === "overview" ? "page" : undefined} className={"mr-1 flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[11px] font-semibold transition " + (active === "overview" ? "bg-[#eaf1eb] text-[#1d5635] ring-1 ring-inset ring-[#d9e5db]" : "text-[#65746a] hover:bg-[#f0f4f0] hover:text-[#244b32]")}><LayoutDashboard size={15}/><span>Vue d'ensemble</span>{active === "overview" && <span className="h-1.5 w-1.5 rounded-full bg-[#b69a58]"/>}</Link>
            <span className="mr-1 hidden h-5 w-px bg-[#e5ebe6] sm:block"/>
            {items.map((item) => { const Icon = item.icon; const selected = item.id === active; return <Link key={item.id} to={item.to} aria-current={selected ? "page" : undefined} className={"flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[11px] font-semibold transition-colors " + (selected ? "bg-[#eaf1eb] text-[#1d5635] ring-1 ring-inset ring-[#d9e5db]" : "text-[#65746a] hover:bg-[#f0f4f0] hover:text-[#244b32]")}><Icon size={15} strokeWidth={selected ? 2.3 : 1.8}/><span>{item.label}</span>{selected && <span className="h-1.5 w-1.5 rounded-full bg-[#b69a58]"/>}</Link>; })}
          </div>
        </nav>
      </header>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
