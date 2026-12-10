import { useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Archive, ArrowLeft, ArrowRight, AtSign, Bell, Check, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, Clock3, File, FileImage, Forward, Inbox, LogOut, Mail, MailPlus, Menu, MoreHorizontal,
  Paperclip, PenLine, Plus, RefreshCw, Reply, Search, Send, Settings2, ShieldCheck, Signature,
  Star, Trash2, UserRound, Users, X, ImagePlus, Eye, EyeOff, BriefcaseBusiness, Smartphone, Copy,
} from "lucide-react";

export const Route = createFileRoute("/mail")({
  head: () => ({ meta: [
    { title: "LT Mail — Messagerie professionnelle" },
    { name: "description", content: "Messagerie professionnelle intégrée de LIGHT TERRA GROUP." },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: MailWorkspace,
});

type MailFolder = "Boîte de réception" | "Messages envoyés" | "Brouillons" | "Favoris" | "Archives" | "Corbeille";
type MailItem = { id: number; from: string; email: string; subject: string; preview: string; date: string; unread?: boolean; starred?: boolean; folder: MailFolder; initials: string; color: string };

const initialMessages: MailItem[] = [
  { id: 1, from: "Direction des opérations", email: "direction@ltgroup-ci.com", subject: "Planning des interventions — semaine prochaine", preview: "Bonjour, veuillez trouver les éléments de coordination pour les équipes terrain…", date: "09:42", unread: true, starred: true, folder: "Boîte de réception", initials: "DO", color: "bg-emerald-100 text-emerald-800" },
  { id: 2, from: "Cabinet Topo Conseil", email: "contact@topoconseil.ci", subject: "Transmission du dossier topographique", preview: "Nous vous transmettons le dossier actualisé relatif au site de Cocody…", date: "Hier", unread: true, folder: "Boîte de réception", initials: "TC", color: "bg-blue-100 text-blue-800" },
  { id: 3, from: "Service administratif", email: "admin@ltgroup-ci.com", subject: "Validation du compte rendu de réunion", preview: "Merci de prendre connaissance du compte rendu et de nous faire parvenir vos observations…", date: "Hier", starred: true, folder: "Boîte de réception", initials: "SA", color: "bg-amber-100 text-amber-800" },
  { id: 4, from: "Partenaire immobilier", email: "projets@partenaire.ci", subject: "Projet résidentiel — pièces complémentaires", preview: "À la suite de nos échanges, vous trouverez les pièces complémentaires demandées…", date: "Mar.", folder: "Boîte de réception", initials: "PI", color: "bg-violet-100 text-violet-800" },
  { id: 5, from: "Équipe communication", email: "communication@ltgroup-ci.com", subject: "Éléments de présentation LT GROUP", preview: "La nouvelle présentation institutionnelle est prête pour votre validation…", date: "Lun.", folder: "Boîte de réception", initials: "EC", color: "bg-rose-100 text-rose-800" },
  { id: 6, from: "Support TPEcloud", email: "support@hostns.io", subject: "Informations de configuration de votre messagerie", preview: "Nous restons disponibles pour vous accompagner dans la configuration de vos boîtes…", date: "02 déc.", folder: "Boîte de réception", initials: "ST", color: "bg-slate-200 text-slate-700" },
];

const folders: { label: MailFolder; icon: typeof Inbox; count?: number }[] = [
  { label: "Boîte de réception", icon: Inbox, count: 2 },
  { label: "Messages envoyés", icon: Send },
  { label: "Brouillons", icon: PenLine, count: 1 },
  { label: "Favoris", icon: Star },
  { label: "Archives", icon: Archive },
  { label: "Corbeille", icon: Trash2 },
];

function MailWorkspace() {
  const [screen, setScreen] = useState<"login" | "workspace">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [folder, setFolder] = useState<MailFolder>("Boîte de réception");
  const [messages, setMessages] = useState(initialMessages);
  const [selected, setSelected] = useState<number | null>(1);
  const [query, setQuery] = useState("");
  const [compose, setCompose] = useState(false);
  const [composeTo, setComposeTo] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [notice, setNotice] = useState("");
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [profile, setProfile] = useState({ firstName: "", lastName: "", role: "", phone: "", email: "", photo: "" });
  const [signatureText, setSignatureText] = useState("");
  const [signatureSaved, setSignatureSaved] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);

  const activeMail = useMemo(() => messages.find((m) => m.id === selected) ?? null, [messages, selected]);
  const visibleMessages = useMemo(() => messages.filter((m) => m.folder === folder || (folder === "Favoris" && m.starred)).filter((m) => [m.from, m.email, m.subject, m.preview].join(" ").toLowerCase().includes(query.toLowerCase())), [messages, folder, query]);

  const openWorkspace = (address?: string) => {
    if (address) {
      setEmail(address);
      setProfile((p) => ({ ...p, email: address }));
    }
    setPassword("");
    setScreen("workspace");
    setNotice("Aperçu de l’espace — le connecteur de messagerie sera activé après la configuration serveur.");
  };

  const updateProfile = (key: keyof typeof profile, value: string) => setProfile((p) => ({ ...p, [key]: value }));
  const generateSignature = () => {
    const fullName = [profile.firstName.trim(), profile.lastName.trim()].filter(Boolean).join(" ");
    const lines = [fullName, profile.role, profile.phone, profile.email || email, "LIGHT TERRA GROUP SARL"];
    setSignatureText(lines.filter(Boolean).join("\\n"));
    setSignatureSaved(false);
  };
  const saveSignature = () => {
    setSignatureSaved(true);
    setNotice("Signature préparée dans cet aperçu. La sauvegarde sur votre compte sera activée avec la connexion mail.");
  };
  const toggleStar = (id: number) => setMessages((list) => list.map((m) => m.id === id ? { ...m, starred: !m.starred } : m));
  const markRead = (id: number) => setMessages((list) => list.map((m) => m.id === id ? { ...m, unread: false } : m));
  const moveTo = (id: number, destination: MailFolder) => {
    setMessages((list) => list.map((m) => m.id === id ? { ...m, folder: destination } : m));
    setSelected(null);
    setNotice(destination === "Corbeille" ? "Message déplacé dans la corbeille (aperçu)." : "Message déplacé (aperçu).");
  };
  const startReply = (forward = false) => {
    if (!activeMail) return;
    setComposeTo(forward ? "" : activeMail.email);
    setComposeSubject((forward ? "Tr : " : "Re : ") + activeMail.subject);
    setComposeBody(forward ? "\\n\\n---------- Message transféré ----------\\nDe : " + activeMail.from + "\\nObjet : " + activeMail.subject + "\\n\\n" + activeMail.preview : "\\n\\nLe " + activeMail.date + ", " + activeMail.from + " a écrit :\\n> " + activeMail.preview);
    setCompose(true);
  };

  if (screen === "login") return (
    <main className="ltmail min-h-dvh bg-[#f4f6f3] text-[#172c23]">
      <div className="grid min-h-dvh lg:grid-cols-[1.05fr_.95fr]">
        <section className="relative hidden overflow-hidden bg-[#102b20] p-12 text-white lg:flex lg:flex-col lg:justify-between">
          <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "linear-gradient(135deg, transparent 45%, rgba(218,190,112,.35)), url('/media/mail-workspace.jpg')", backgroundSize: "cover", backgroundPosition: "center" }} />
          <div className="absolute -right-32 top-20 h-[34rem] w-[34rem] rounded-full border border-white/10" />
          <div className="absolute -right-12 top-40 h-[25rem] w-[25rem] rounded-full border border-white/10" />
          <a href="/" className="relative z-10 flex items-center gap-3">
            <img src="/favicon.png" alt="LT GROUP" className="h-12 w-12 rounded-xl bg-white object-contain p-1.5" />
            <span><strong className="block text-sm tracking-[.2em]">LT GROUP</strong><small className="text-[10px] tracking-[.18em] text-white/55">LIGHT TERRA GROUP SARL</small></span>
          </a>
          <div className="relative z-10 max-w-xl pb-10">
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[10px] uppercase tracking-[.2em] text-[#e0c77d]"><span className="h-1.5 w-1.5 rounded-full bg-[#e0c77d]" /> Espace de communication</span>
            <h1 className="text-5xl font-semibold leading-[1.08] tracking-tight xl:text-6xl">Votre travail.<br /><span className="text-[#d9bf78]">Vos échanges.</span><br />Un seul espace.</h1>
            <p className="mt-6 max-w-md text-sm leading-7 text-white/65">Une messagerie professionnelle pensée pour les équipes LT GROUP : claire, confidentielle et accessible sur tous vos appareils.</p>
            <div className="mt-10 flex items-center gap-6 text-[11px] text-white/55"><span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#d9bf78]" /> Accès personnel</span><span className="flex items-center gap-2"><Smartphone className="h-4 w-4 text-[#d9bf78]" /> Multi-appareils</span></div>
          </div>
          <p className="relative z-10 text-[10px] tracking-wide text-white/35">© {new Date().getFullYear()} LIGHT TERRA GROUP SARL · Abidjan, Côte d’Ivoire</p>
        </section>
        <section className="flex min-h-dvh items-center justify-center px-5 py-10 sm:px-10">
          <div className="w-full max-w-md">
            <a href="/" className="mb-10 flex items-center gap-2 text-xs font-semibold text-slate-500 lg:hidden"><img src="/favicon.png" className="h-8 w-8 rounded-lg object-contain" alt="LT GROUP" /> LT GROUP <span className="font-normal">/ LT Mail</span></a>
            <div className="mb-8">
              <div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-[#e6eee8] text-[#1d5b3c]"><Mail className="h-5 w-5" /></div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[.2em] text-[#9b7d35]">LT MAIL · ESPACE PRIVÉ</p>
              <h2 className="text-3xl font-semibold tracking-tight">Bon retour parmi nous.</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">Connectez-vous avec votre adresse professionnelle LT GROUP.</p>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); openWorkspace(email); }} className="space-y-4">
              <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-700">Adresse e-mail</span><span className="relative block"><AtSign className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="prenom.nom@ltgroup-ci.com" className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none transition focus:border-[#427b58] focus:ring-4 focus:ring-[#427b58]/10" /></span></label>
              <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-700">Mot de passe</span><span className="relative block"><input type={showPassword ? "text" : "password"} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Votre mot de passe" className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 pr-12 text-sm outline-none transition focus:border-[#427b58] focus:ring-4 focus:ring-[#427b58]/10" /><button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Afficher ou masquer le mot de passe">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></span></label>
              <button type="submit" className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#173b2b] text-sm font-semibold text-white shadow-lg shadow-[#173b2b]/15 transition hover:-translate-y-0.5 hover:bg-[#24543b]">Se connecter <ArrowRight className="h-4 w-4" /></button>
            </form>
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#e5e9e4] bg-white p-3.5 text-[11px] leading-5 text-slate-500"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#39744e]" /><span>Vos identifiants servent uniquement à l’authentification de votre boîte. Ils ne sont pas conservés dans le navigateur.</span></div>
            <button type="button" onClick={() => openWorkspace()} className="mt-5 w-full text-center text-xs font-medium text-[#39744e] underline-offset-4 hover:underline">Explorer l’interface de démonstration</button>
            <div className="mt-12 flex items-center justify-between border-t border-slate-200 pt-5 text-[10px] text-slate-400"><span>Besoin d’aide ? Contactez l’administrateur.</span><a href="/" className="hover:text-slate-700">Retour au site</a></div>
          </div>
        </section>
      </div>
    </main>
  );

  return (
    <main className="ltmail min-h-dvh bg-[#f5f7f5] text-[#1c2e25]">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#e7ebe7] bg-white/95 px-4 backdrop-blur-xl sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"><Menu className="h-5 w-5" /></button>
          <a href="/" className="flex shrink-0 items-center gap-2.5"><img src="/favicon.png" alt="LT GROUP" className="h-9 w-9 rounded-lg object-contain" /><span className="hidden sm:block"><strong className="block text-xs tracking-[.14em]">LT MAIL</strong><small className="text-[9px] text-slate-400">LIGHT TERRA GROUP</small></span></a>
          <div className="mx-2 hidden h-7 w-px bg-slate-200 sm:block" />
          <div className="relative hidden w-[min(34vw,430px)] md:block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher dans les messages…" className="h-10 w-full rounded-xl bg-[#f3f6f3] pl-9 pr-4 text-xs outline-none ring-1 ring-transparent focus:bg-white focus:ring-[#b9cbbd]" /></div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="hidden items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1.5 text-[9px] font-semibold text-amber-800 sm:inline-flex"><span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> APERÇU</span>
          <button onClick={() => setSignatureOpen(true)} className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 md:flex"><Signature className="h-4 w-4" /> Ma signature</button>
          <button onClick={() => setShowProfile(!showProfile)} className="flex items-center gap-2 rounded-full p-1 hover:bg-slate-100"><span className="grid h-8 w-8 place-items-center overflow-hidden rounded-full bg-[#dce9df] text-[11px] font-bold text-[#24543b]">{profile.photo ? <img src={profile.photo} className="h-full w-full object-cover" /> : (profile.firstName[0] || email[0] || "L").toUpperCase()}</span><ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 sm:block" /></button>
          {showProfile && <div className="absolute right-4 top-14 z-40 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-xl"><p className="text-xs font-semibold">{[profile.firstName, profile.lastName].filter(Boolean).join(" ") || "Votre espace LT GROUP"}</p><p className="mt-1 truncate text-[11px] text-slate-500">{email || "Adresse non renseignée"}</p><button onClick={() => { setShowProfile(false); setSignatureOpen(true); }} className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs hover:bg-slate-50"><UserRound className="h-4 w-4" /> Profil et signature</button><button onClick={() => { setScreen("login"); setShowProfile(false); setEmail(""); }} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs text-rose-600 hover:bg-rose-50"><LogOut className="h-4 w-4" /> Déconnexion</button></div>}
        </div>
      </header>

      <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-[1700px]">
        <aside className={(sidebarOpen ? "fixed inset-y-16 left-0 z-20 flex shadow-2xl " : "hidden ") + "w-[250px] shrink-0 flex-col border-r border-[#e7ebe7] bg-[#fbfcfb] p-4 lg:static lg:flex lg:shadow-none"}>
          <button onClick={() => { setCompose(true); setSidebarOpen(false); }} className="mb-6 flex h-11 items-center justify-center gap-2 rounded-xl bg-[#173b2b] text-xs font-semibold text-white shadow-md shadow-[#173b2b]/15 transition hover:bg-[#24543b]"><MailPlus className="h-4 w-4" /> Nouveau message</button>
          <p className="mb-2 px-2 text-[9px] font-bold uppercase tracking-[.16em] text-slate-400">MESSAGERIE</p>
          <nav className="space-y-1">
            {folders.map(({ label, icon: Icon, count }) => <button key={label} onClick={() => { setFolder(label); setSelected(null); setSidebarOpen(false); }} className={"flex h-10 w-full items-center justify-between rounded-lg px-3 text-xs transition " + (folder === label ? "bg-[#eaf1eb] font-semibold text-[#24543b]" : "text-slate-600 hover:bg-slate-100")}><span className="flex items-center gap-3"><Icon className="h-4 w-4" />{label}</span>{count ? <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#39744e]">{count}</span> : null}</button>)}
          </nav>
          <div className="my-5 border-t border-slate-200" />
          <div className="flex items-center justify-between px-2"><p className="text-[9px] font-bold uppercase tracking-[.16em] text-slate-400">VOTRE ESPACE</p><button onClick={() => setSignatureOpen(true)} className="rounded p-1 text-slate-400 hover:bg-slate-100"><Settings2 className="h-3.5 w-3.5" /></button></div>
          <button onClick={() => setSignatureOpen(true)} className="mt-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs text-slate-600 hover:bg-slate-100"><Signature className="h-4 w-4" /> Signature professionnelle</button>
          <button onClick={() => setSignatureOpen(true)} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs text-slate-600 hover:bg-slate-100"><BriefcaseBusiness className="h-4 w-4" /> Carte de visite digitale</button>
          <div className="mt-auto rounded-xl bg-[#eef3ee] p-3"><div className="flex items-center gap-2 text-[10px] font-semibold text-[#315b40]"><ShieldCheck className="h-4 w-4" /> Espace confidentiel</div><p className="mt-1.5 text-[10px] leading-4 text-slate-500">La connexion sécurisée et la synchronisation seront activées avec le serveur de messagerie.</p></div>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col p-3 sm:p-5">
          {notice && <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] leading-5 text-amber-900"><CircleHelp className="mt-0.5 h-4 w-4 shrink-0" /><span>{notice}</span><button onClick={() => setNotice("")} className="ml-auto p-0.5"><X className="h-3.5 w-3.5" /></button></div>}
          <div className="mb-4 flex items-center justify-between gap-3">
            <div><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#9a7b36]">ESPACE DE TRAVAIL</p><h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{folder}</h1><p className="mt-1 text-[11px] text-slate-500">{visibleMessages.length} conversation{visibleMessages.length > 1 ? "s" : ""} · {email || "Aperçu LT GROUP"}</p></div>
            <div className="flex items-center gap-1.5"><button onClick={() => setNotice("Actualisation disponible après activation de la connexion au serveur.")} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50" title="Actualiser"><RefreshCw className="h-4 w-4" /></button><button onClick={() => setSignatureOpen(true)} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 md:hidden" title="Signature"><Signature className="h-4 w-4" /></button></div>
          </div>
          <div className="grid min-h-[620px] flex-1 overflow-hidden rounded-2xl border border-[#e4e9e4] bg-white shadow-sm xl:grid-cols-[minmax(310px,390px)_minmax(0,1fr)]">
            <div className={(selected ? "hidden xl:flex " : "flex ") + "min-w-0 flex-col border-r border-[#edf0ed]"}>
              <div className="flex items-center justify-between border-b border-[#edf0ed] px-4 py-3"><div className="flex items-center gap-2"><input type="checkbox" aria-label="Sélectionner tous les messages" className="accent-[#285b3d]" /><span className="text-[10px] font-medium text-slate-500">Sélectionner</span></div><button onClick={() => setNotice("Options de tri disponibles avec la connexion serveur.")} className="flex items-center gap-1 text-[10px] text-slate-500">Plus récents <ChevronDown className="h-3 w-3" /></button></div>
              <div className="border-b border-[#edf0ed] px-3 py-2 md:hidden"><div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher…" className="h-9 w-full rounded-lg bg-slate-50 pl-9 pr-3 text-xs outline-none" /></div></div>
              <div className="flex-1 overflow-y-auto">
                {visibleMessages.map((mail) => <button key={mail.id} onClick={() => { setSelected(mail.id); markRead(mail.id); }} className={"group flex w-full gap-3 border-b border-[#f0f2f0] px-4 py-4 text-left transition hover:bg-[#f8faf8] " + (selected === mail.id ? "bg-[#f0f5f0] xl:bg-[#f8faf8]" : "")}>
                  <span className={"grid h-9 w-9 shrink-0 place-items-center rounded-full text-[10px] font-bold " + mail.color}>{mail.initials}</span>
                  <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className={"truncate text-xs " + (mail.unread ? "font-bold text-slate-900" : "font-medium text-slate-700")}>{mail.from}</span><span className="shrink-0 text-[9px] text-slate-400">{mail.date}</span></span><span className="mt-1 flex items-center justify-between gap-2"><span className={"truncate text-[11px] " + (mail.unread ? "font-semibold text-slate-800" : "text-slate-600")}>{mail.subject}</span><span className="flex shrink-0 items-center gap-1">{mail.starred && <Star className="h-3 w-3 fill-[#c5a34f] text-[#c5a34f]" />}{mail.unread && <span className="h-1.5 w-1.5 rounded-full bg-[#3d8055]" />}</span></span><span className="mt-1 block truncate text-[10px] text-slate-400">{mail.preview}</span></span>
                </button>)}
                {!visibleMessages.length && <div className="p-10 text-center text-xs text-slate-400">Aucun message dans ce dossier.</div>}
              </div>
              <div className="border-t border-[#edf0ed] px-4 py-3 text-[10px] text-slate-400">Affichage de démonstration · données fictives</div>
            </div>

            <div className={(selected ? "flex " : "hidden xl:flex ") + "min-w-0 flex-col"}>
              {activeMail ? <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf0ed] px-4 py-3 sm:px-6"><div className="flex items-center gap-1"><button onClick={() => setSelected(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 xl:hidden"><ArrowLeft className="h-4 w-4" /></button><button onClick={() => toggleStar(activeMail.id)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><Star className={"h-4 w-4 " + (activeMail.starred ? "fill-[#c5a34f] text-[#c5a34f]" : "")} /></button><button onClick={() => moveTo(activeMail.id, "Archives")} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" title="Archiver"><Archive className="h-4 w-4" /></button><button onClick={() => moveTo(activeMail.id, "Corbeille")} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" title="Supprimer"><Trash2 className="h-4 w-4" /></button></div><div className="flex items-center gap-1"><button onClick={() => setNotice("Message précédent (aperçu).")} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><ChevronLeft className="h-4 w-4" /></button><button onClick={() => setNotice("Message suivant (aperçu).")} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><ChevronRight className="h-4 w-4" /></button><button onClick={() => setNotice("Autres actions disponibles après connexion.")} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><MoreHorizontal className="h-4 w-4" /></button></div></div>
                <article className="flex-1 overflow-y-auto p-5 sm:p-8">
                  <div className="mx-auto max-w-3xl">
                    <div className="mb-7"><span className="mb-3 inline-flex rounded-full bg-[#edf4ee] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-wide text-[#386849]">Message professionnel</span><h2 className="text-xl font-semibold leading-snug tracking-tight text-slate-900 sm:text-2xl">{activeMail.subject}</h2></div>
                    <div className="flex items-start gap-3 border-y border-[#edf0ed] py-5"><span className={"grid h-10 w-10 shrink-0 place-items-center rounded-full text-xs font-bold " + activeMail.color}>{activeMail.initials}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-semibold text-slate-800">{activeMail.from}</p><span className="text-[10px] text-slate-400">{activeMail.date}</span></div><p className="mt-1 truncate text-[10px] text-slate-400">{activeMail.email}</p><p className="mt-1 text-[10px] text-slate-400">À : {email || "contact@ltgroup-ci.com"}</p></div></div>
                    <div className="min-h-[230px] py-7 text-sm leading-8 text-slate-600"><p>Bonjour,</p><p className="mt-4">{activeMail.preview}</p><p className="mt-4">Nous vous remercions pour votre collaboration. Nous restons disponibles pour toute précision complémentaire.</p><p className="mt-5">Bien cordialement,</p><div className="mt-6 inline-flex items-center gap-3 rounded-xl border border-[#e6ebe6] bg-[#fafcfa] p-3"><img src="/favicon.png" alt="LT GROUP" className="h-10 w-10 rounded-lg bg-white object-contain p-1" /><span><strong className="block text-[11px] tracking-wide text-[#214632]">LIGHT TERRA GROUP SARL</strong><small className="text-[10px] text-slate-400">Bâtir la terre, éclairer l’avenir</small></span></div></div>
                    <div className="flex flex-wrap gap-2 border-t border-[#edf0ed] pt-5"><button onClick={() => startReply(false)} className="flex h-10 items-center gap-2 rounded-lg bg-[#173b2b] px-4 text-[11px] font-semibold text-white hover:bg-[#24543b]"><Reply className="h-3.5 w-3.5" /> Répondre</button><button onClick={() => startReply(true)} className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-4 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"><Forward className="h-3.5 w-3.5" /> Transférer</button></div>
                  </div>
                </article>
              </> : <div className="flex flex-1 flex-col items-center justify-center p-8 text-center"><div className="grid h-16 w-16 place-items-center rounded-2xl bg-[#eef3ee] text-[#427454]"><Mail className="h-7 w-7" /></div><h2 className="mt-5 text-base font-semibold">Votre espace de messagerie</h2><p className="mt-2 max-w-xs text-xs leading-6 text-slate-400">Sélectionnez un message pour le lire ou rédigez une nouvelle communication.</p><button onClick={() => setCompose(true)} className="mt-5 flex h-10 items-center gap-2 rounded-lg bg-[#173b2b] px-4 text-xs font-semibold text-white"><PenLine className="h-4 w-4" /> Rédiger un message</button></div>}
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 px-1 text-[9px] text-slate-400"><span>LT MAIL · LIGHT TERRA GROUP SARL</span><span className="flex items-center gap-1"><ShieldCheck className="h-3 w-3" /> Connexion réelle à finaliser</span></div>
        </section>
      </div>

      {compose && <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0b1c13]/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-5"><section className="flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl"><header className="flex items-center justify-between bg-[#173b2b] px-5 py-3 text-white"><div className="flex items-center gap-2"><PenLine className="h-4 w-4" /><strong className="text-xs">Nouveau message</strong></div><button onClick={() => setCompose(false)} className="rounded-lg p-1.5 text-white/70 hover:bg-white/10"><X className="h-4 w-4" /></button></header><div className="space-y-3 p-4 sm:p-5"><label className="flex items-center gap-3 border-b border-slate-100 pb-3"><span className="w-14 text-[11px] text-slate-400">À</span><input value={composeTo} onChange={(e) => setComposeTo(e.target.value)} placeholder="destinataire@exemple.com" className="min-w-0 flex-1 text-xs outline-none" /></label><label className="flex items-center gap-3 border-b border-slate-100 pb-3"><span className="w-14 text-[11px] text-slate-400">Objet</span><input value={composeSubject} onChange={(e) => setComposeSubject(e.target.value)} placeholder="Objet du message" className="min-w-0 flex-1 text-xs outline-none" /></label><textarea value={composeBody} onChange={(e) => setComposeBody(e.target.value)} placeholder="Écrivez votre message ici…" className="min-h-[220px] w-full resize-y rounded-lg bg-[#fafbfa] p-3 text-xs leading-6 outline-none focus:ring-1 focus:ring-[#9eb8a4]" /><div className="rounded-xl border border-dashed border-[#d9e3da] bg-[#f7faf7] p-3"><div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 text-[10px] font-semibold text-[#315b40]"><Signature className="h-4 w-4" /> Signature professionnelle</span><button onClick={() => { setCompose(false); setSignatureOpen(true); }} className="text-[10px] font-semibold text-[#39744e] underline">Modifier</button></div><p className="mt-2 whitespace-pre-line text-[10px] leading-5 text-slate-500">{signatureText || "Votre signature sera ajoutée ici après sa création."}</p></div></div><footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:px-5"><div className="flex items-center gap-1"><button onClick={() => setNotice("Ajout de pièces jointes disponible après activation du service mail.")} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" title="Joindre un fichier"><Paperclip className="h-4 w-4" /></button><button onClick={() => setNotice("Enregistrement du brouillon disponible avec le compte connecté.")} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" title="Enregistrer le brouillon"><Archive className="h-4 w-4" /></button></div><div className="flex items-center gap-2"><button onClick={() => setCompose(false)} className="rounded-lg px-3 py-2 text-[11px] font-semibold text-slate-500 hover:bg-slate-100">Fermer</button><button onClick={() => setNotice("Le message est préparé, mais son envoi attend l’activation du connecteur SMTP.")} className="flex h-9 items-center gap-2 rounded-lg bg-[#173b2b] px-4 text-[11px] font-semibold text-white hover:bg-[#24543b]"><Send className="h-3.5 w-3.5" /> Envoyer</button></div></footer></section></div>}

      {signatureOpen && <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-[#0b1c13]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-5"><section className="my-auto w-full max-w-4xl overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl"><header className="flex items-center justify-between bg-[#173b2b] px-5 py-4 text-white sm:px-6"><div><p className="text-[9px] font-bold uppercase tracking-[.18em] text-[#d9bf78]">Identité professionnelle</p><h2 className="mt-1 text-base font-semibold">Signature & carte de visite digitale</h2></div><button onClick={() => setSignatureOpen(false)} className="rounded-lg p-2 text-white/70 hover:bg-white/10"><X className="h-4 w-4" /></button></header><div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[1fr_.9fr]"><div><p className="mb-4 text-xs leading-5 text-slate-500">Renseignez vos informations. LT Mail prépare automatiquement une signature professionnelle que vous pouvez ensuite personnaliser.</p><div className="mb-4 flex items-center gap-3"><div className="grid h-16 w-16 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-[#f4f7f4]">{profile.photo ? <img src={profile.photo} alt="Portrait" className="h-full w-full object-cover" /> : <UserRound className="h-6 w-6 text-slate-300" />}</div><div><button onClick={() => photoInput.current?.click()} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"><ImagePlus className="h-3.5 w-3.5" /> Ajouter une photo</button><input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) updateProfile("photo", URL.createObjectURL(file)); }} /><p className="mt-1 text-[9px] text-slate-400">Portrait carré conseillé</p></div></div><div className="grid grid-cols-2 gap-3"><label className="block"><span className="mb-1 block text-[10px] font-semibold text-slate-600">Prénom</span><input value={profile.firstName} onChange={(e) => updateProfile("firstName", e.target.value)} placeholder="Prénom" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#6f9a79]" /></label><label className="block"><span className="mb-1 block text-[10px] font-semibold text-slate-600">Nom</span><input value={profile.lastName} onChange={(e) => updateProfile("lastName", e.target.value)} placeholder="NOM" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs uppercase outline-none focus:border-[#6f9a79]" /></label><label className="col-span-2 block"><span className="mb-1 block text-[10px] font-semibold text-slate-600">Poste / Fonction</span><input value={profile.role} onChange={(e) => updateProfile("role", e.target.value)} placeholder="Ex. Responsable administratif" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#6f9a79]" /></label><label className="block"><span className="mb-1 block text-[10px] font-semibold text-slate-600">Téléphone</span><input value={profile.phone} onChange={(e) => updateProfile("phone", e.target.value)} placeholder="+225 07…" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#6f9a79]" /></label><label className="block"><span className="mb-1 block text-[10px] font-semibold text-slate-600">E-mail professionnel</span><input type="email" value={profile.email || email} onChange={(e) => updateProfile("email", e.target.value)} placeholder="nom@ltgroup-ci.com" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#6f9a79]" /></label></div><button onClick={generateSignature} className="mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#eaf1eb] text-[11px] font-semibold text-[#285b3d] hover:bg-[#dfeae1]"><Signature className="h-4 w-4" /> Générer ma signature</button></div><div className="min-w-0"><div className="mb-2 flex items-center justify-between"><p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">APERÇU DE LA CARTE</p><span className="rounded-full bg-[#edf4ee] px-2 py-1 text-[9px] font-semibold text-[#386849]">Format compact</span></div><div className="overflow-hidden rounded-2xl border border-[#dfe7df] bg-[#f8faf8] shadow-sm"><div className="h-2 bg-[#d4b96f]" /><div className="p-5"><div className="flex items-start justify-between gap-3"><img src="/favicon.png" alt="Logo LT GROUP" className="h-12 w-12 rounded-xl bg-white object-contain p-1.5 shadow-sm" /><span className="text-right text-[8px] font-bold uppercase tracking-[.17em] text-[#67816e]">LIGHT TERRA<br />GROUP SARL</span></div><div className="mt-6 flex items-center gap-3">{profile.photo ? <img src={profile.photo} className="h-14 w-14 rounded-xl object-cover" alt="Portrait" /> : <div className="grid h-14 w-14 place-items-center rounded-xl bg-[#e5eee6] text-[#376449]"><UserRound className="h-6 w-6" /></div>}<div className="min-w-0"><p className="truncate text-sm font-bold uppercase text-[#173b2b]">{[profile.firstName, profile.lastName].filter(Boolean).join(" ") || "Prénom NOM"}</p><p className="mt-1 truncate text-[10px] text-slate-500">{profile.role || "Fonction / Poste"}</p></div></div><div className="mt-5 space-y-2 border-t border-[#e3e9e3] pt-4 text-[10px] text-slate-600"><p className="flex items-center gap-2"><Smartphone className="h-3.5 w-3.5 text-[#64846b]" />{profile.phone || "+225 00 00 00 00 00"}</p><p className="flex items-center gap-2 break-all"><AtSign className="h-3.5 w-3.5 shrink-0 text-[#64846b]" />{profile.email || email || "prenom.nom@ltgroup-ci.com"}</p><p className="pt-1 text-[9px] font-medium tracking-wide text-[#52715b]">Bâtir la terre, éclairer l’avenir</p></div></div><div className="bg-[#173b2b] px-5 py-2.5 text-[9px] tracking-wide text-white/75">Abidjan · Côte d’Ivoire <span className="float-right text-[#d9bf78]">LTGROUP-CI.COM</span></div></div><label className="mt-4 block"><span className="mb-1.5 block text-[10px] font-semibold text-slate-600">Signature modifiable (texte, pas de code HTML)</span><textarea value={signatureText} onChange={(e) => { setSignatureText(e.target.value); setSignatureSaved(false); }} placeholder="Cliquez sur « Générer ma signature » pour commencer…" className="min-h-[105px] w-full rounded-xl border border-slate-200 p-3 text-[11px] leading-5 outline-none focus:border-[#6f9a79]" /></label><div className="mt-3 flex flex-wrap gap-2"><button onClick={saveSignature} className="flex h-9 flex-1 items-center justify-center gap-2 rounded-lg bg-[#173b2b] px-3 text-[10px] font-semibold text-white hover:bg-[#24543b]"><Check className="h-3.5 w-3.5" /> Enregistrer la signature</button><button onClick={() => { navigator.clipboard?.writeText(signatureText); setNotice("Signature copiée (texte)."); }} className="flex h-9 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"><Copy className="h-3.5 w-3.5" /> Copier</button></div>{signatureSaved && <p className="mt-2 text-[10px] text-[#39744e]">Signature préparée. La synchronisation au compte sera activée après connexion du serveur.</p>}</div></div><footer className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-3 sm:px-6"><span className="text-[9px] text-slate-400">Signature en texte modifiable · Carte de visite avec logo LT GROUP</span><button onClick={() => setSignatureOpen(false)} className="rounded-lg px-4 py-2 text-[10px] font-semibold text-slate-600 hover:bg-slate-200">Terminer</button></footer></section></div>}
    </main>
  );
}
