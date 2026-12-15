import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, CalendarDays, Cloud, Command, FileText, LayoutDashboard, Mail, Menu, Search, Settings, Video, X } from "lucide-react";
import { useState } from "react";

type CommModule = "mail" | "agenda" | "reunion" | "workspace" | "drive";
const items = [
  { id: "mail" as const, label: "Messagerie", short: "Mail", to: "/mail", icon: Mail },
  { id: "agenda" as const, label: "Agenda", short: "Agenda", to: "/agenda", icon: CalendarDays },
  { id: "reunion" as const, label: "Visioconférence", short: "Visio", to: "/reunion", icon: Video },
  { id: "workspace" as const, label: "Espace de travail", short: "Workspace", to: "/workspace", icon: FileText },
  { id: "drive" as const, label: "Fichiers et dossiers", short: "Drive", to: "/drive", icon: Cloud },
] as const;

export function CommShell({ active, children }: { active: CommModule; children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const activeItem = items.find((item) => item.id === active)!;
  return (
    <div className="ltg-comm-shell flex min-h-dvh flex-col bg-[#f4f6f3] text-[#172b21]">
      <header className="sticky top-0 z-[60] flex h-14 shrink-0 items-center gap-3 border-b border-[#dce5dd] bg-white/95 px-3 shadow-[0_1px_8px_rgba(20,50,32,.04)] backdrop-blur-xl sm:px-5">
        <button type="button" onClick={() => setMobileOpen((v) => !v)} aria-label="Ouvrir la navigation" className="grid h-9 w-9 place-items-center rounded-xl text-[#315b40] hover:bg-[#edf3ee] lg:hidden">{mobileOpen ? <X size={19}/> : <Menu size={19}/>}</button>
        <Link to="/mail" className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#173b2b] text-[11px] font-black tracking-tight text-[#d9c38a] shadow-sm">LTG</span>
          <span className="hidden min-w-0 sm:block"><span className="block text-[13px] font-extrabold tracking-[.12em] text-[#173b2b]">LTG_COMM</span><span className="block text-[9px] font-medium tracking-[.12em] text-[#829087]">LIGHT TERRA GROUP</span></span>
        </Link>
        <div className="mx-2 hidden h-7 w-px bg-[#e5ebe6] sm:block"/>
        <div className="min-w-0 flex-1"><div className="flex h-9 max-w-xl items-center gap-2 rounded-xl border border-[#e5ebe6] bg-[#f7f9f7] px-3 text-[#87948a]"><Search size={15}/><span className="truncate text-[11px]">Rechercher dans LTG_Comm…</span><span className="ml-auto hidden items-center gap-1 rounded-md border border-[#e0e6e1] bg-white px-1.5 py-0.5 text-[9px] sm:flex"><Command size={10}/> K</span></div></div>
        <button type="button" aria-label="Notifications" className="relative grid h-9 w-9 place-items-center rounded-xl text-[#607267] hover:bg-[#edf3ee]"><Bell size={17}/><span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#b99b55] ring-2 ring-white"/></button>
        <button type="button" aria-label="Paramètres" className="hidden h-9 w-9 place-items-center rounded-xl text-[#607267] hover:bg-[#edf3ee] sm:grid"><Settings size={17}/></button>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#dce5dd] bg-[#eaf0eb] text-[10px] font-bold text-[#315b40]">LT</span>
      </header>
      <div className="relative flex min-h-0 flex-1">
        <aside className="hidden w-[218px] shrink-0 flex-col border-r border-[#dce5dd] bg-[#fbfcfb] p-3 lg:flex">
          <div className="px-2 pb-3 pt-2 text-[9px] font-bold uppercase tracking-[.16em] text-[#9aa69d]">Espace collaboratif</div>
          <Link to="/mail" className="mb-2 flex h-9 items-center gap-2 rounded-xl bg-[#173b2b] px-3 text-[11px] font-semibold text-white shadow-sm"><LayoutDashboard size={15}/> Vue d'ensemble</Link>
          <div className="mb-2 mt-3 px-2 text-[9px] font-bold uppercase tracking-[.16em] text-[#9aa69d]">Applications</div>
          <nav className="space-y-1">{items.map((item) => { const Icon = item.icon; const selected = item.id === active; return <Link key={item.id} to={item.to} className={"group flex h-10 items-center gap-3 rounded-xl px-3 text-[11px] font-semibold transition-colors " + (selected ? "bg-[#eaf1eb] text-[#1d5635] ring-1 ring-inset ring-[#d9e5db]" : "text-[#65746a] hover:bg-[#f0f4f0] hover:text-[#244b32]")}><Icon size={16} strokeWidth={selected ? 2.3 : 1.8}/><span className="flex-1">{item.label}</span>{selected && <span className="h-1.5 w-1.5 rounded-full bg-[#b69a58]"/>}</Link>; })}</nav>
          <div className="mt-auto rounded-xl border border-[#e4eae5] bg-white p-3"><div className="text-[10px] font-bold text-[#294a35]">LIGHT TERRA GROUP</div><div className="mt-1 text-[9px] leading-4 text-[#89958c]">Votre environnement professionnel sécurisé.</div></div>
        </aside>
        <div className="min-w-0 flex-1 pb-[62px] lg:pb-0">{children}</div>
        {mobileOpen && <><button aria-label="Fermer la navigation" onClick={() => setMobileOpen(false)} className="fixed inset-14 z-[65] bg-[#10251a]/30 lg:hidden"/><aside className="fixed bottom-0 left-0 top-14 z-[70] w-[min(82vw,290px)] border-r border-[#dce5dd] bg-white p-3 shadow-2xl lg:hidden"><div className="mb-3 px-2 py-2 text-[10px] font-bold uppercase tracking-[.15em] text-[#89958c]">Applications LTG_Comm</div>{items.map((item) => {const Icon=item.icon;return <Link key={item.id} to={item.to} onClick={()=>setMobileOpen(false)} className={"mb-1 flex h-11 items-center gap-3 rounded-xl px-3 text-xs font-semibold "+(item.id===active?"bg-[#eaf1eb] text-[#1d5635]":"text-[#65746a] hover:bg-[#f4f7f4]")}><Icon size={17}/>{item.label}</Link>;})}</aside></>}
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-[55] grid h-[62px] grid-cols-5 border-t border-[#dce5dd] bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">{items.map((item)=>{const Icon=item.icon;return <Link key={item.id} to={item.to} className={"flex min-w-0 flex-col items-center justify-center gap-1 text-[9px] font-semibold "+(item.id===active?"text-[#1d5635]":"text-[#849087]")}><Icon size={18} strokeWidth={item.id===active?2.3:1.8}/><span className="max-w-full truncate">{item.short}</span></Link>;})}</nav>
    </div>
  );
}
