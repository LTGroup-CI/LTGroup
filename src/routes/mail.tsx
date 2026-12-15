import { useEffect, useMemo, useRef, useState } from "react";
import { CommShell } from "@/components/comm/CommShell";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { mailLogin, mailList, mailSend, mailSetFlags, mailMove, mailSaveDraft, mailDeleteDraft, mailContacts } from "@/lib/mail.functions";
import {
  Archive, ArrowLeft, ArrowRight, AtSign, Check, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, Forward, Inbox, LogOut, Mail, MailPlus, Menu, MoreHorizontal, Paperclip, PenLine, Download,
  RefreshCw, Reply, Search, Send, Settings2, ShieldCheck, Signature, Star, Trash2, UserRound,
  X, ImagePlus, Eye, EyeOff, Copy, Share2, Smartphone, Bell, Volume2, VolumeX, Monitor, CheckCircle2, CalendarDays, Video,
} from "lucide-react";

import { BriefcaseBusiness, HardDrive } from "lucide-react";

export const Route = createFileRoute("/mail")({
  head: () => ({ meta: [
    { title: "LT Mail — Messagerie professionnelle" },
    { name: "description", content: "Messagerie professionnelle intégrée de LIGHT TERRA GROUP." },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: MailWorkspace,
});

type MailFolder = "Boîte de réception" | "Messages envoyés" | "Brouillons" | "Favoris" | "Archives" | "Corbeille";
type InboxCategory = "Principal" | "Promotions" | "Réseaux sociaux" | "Notifications" | "Forums";
type MailItem = { id: string; uid: number; replyTo?: { name: string; email: string }[]; from: string; email: string; subject: string; preview: string; text: string; html?: string; date: string; sortDate?: number; unread?: boolean; starred?: boolean; folder: MailFolder; initials: string; color: string; to?: { name: string; email: string }[]; cc?: { name: string; email: string }[]; bcc?: { name: string; email: string }[]; messageId?: string; references?: string; attachments: { filename: string; contentType: string; size: number; content: string }[] };

const classifyInboxMessage = (mail: MailItem): InboxCategory => {
  const from = (mail.email + " " + mail.from).toLowerCase();
  const content = (mail.subject + " " + mail.preview + " " + mail.text).toLowerCase();
  if (/unsubscribe|désabonn|se désinscrire|newsletter|liste de diffusion|forum|discussion group/.test(content) || /listserv|groups[.]|forum|discourse/.test(from)) return "Forums";
  if (/linkedin|facebook|instagram|tiktok|x[.]com|twitter|whatsapp|youtube|pinterest/.test(from) || /vous a suivi|a commenté|nouveau commentaire|invitation à rejoindre|nouvelle connexion|a aimé votre/.test(content)) return "Réseaux sociaux";
  if (/promotion|promotions|offre spéciale|code promo|coupon|réduction|remise|soldes|vente privée|black friday|marketing/.test(content) || /promo|deals|offers|marketing|shop|store|newsletter/.test(from)) return "Promotions";
  if (/facture|reçu|confirmation|sécurité|mot de passe|alerte|notification|livraison|paiement|rendez-vous|réservation|vérification|code de connexion/.test(content) || /no.?reply|noreply|notifications?@|billing@|support@/.test(from)) return "Notifications";
  return "Principal";
};
const inboxCategories: InboxCategory[] = ["Principal", "Promotions", "Réseaux sociaux", "Notifications", "Forums"];
const initialMessages: MailItem[] = [];
const escapeReplyHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char);
const quoteReplyHtml = (value: string) => escapeReplyHtml(value).replace(/\r?\n/g, "<br>");

/** Convertit les marqueurs textuels courants en listes HTML, sans toucher au contenu stocké. */
const detectPlainTextFormatting = (value: string) => {
  const lines = value.replace(/\r/g, "").split("\n");
  const inline = (raw: string) => {
    let html = escapeReplyHtml(raw);
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/__([^_]+)__/g, "<u>$1</u>");
    html = html.replace(/~~([^~]+)~~/g, "<s>$1</s>");
    html = html.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
    html = html.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>');
    return html;
  };
  const out: string[] = [];
  let list: "ul" | "ol" | null = null;
  const closeList = () => { if (list) out.push("</" + list + ">"); list = null; };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { closeList(); continue; }
    const bullet = line.match(/^(?:[•●▪◦‣*-])\s+(.+)$/);
    const numbered = line.match(/^(?:\d{1,3}[.)]|[a-zA-Z][.)])\s+(.+)$/);
    if (bullet || numbered) {
      const next: "ul" | "ol" = bullet ? "ul" : "ol";
      if (list !== next) { closeList(); list = next; out.push("<" + list + ">"); }
      out.push("<li>" + inline((bullet || numbered)![1]) + "</li>");
      continue;
    }
    closeList();
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) { const level = heading[1].length; out.push("<h" + level + ">" + inline(heading[2]) + "</h" + level + ">"); }
    else if (/^>\s?/.test(line)) out.push("<blockquote>" + inline(line.replace(/^>\s?/, "")) + "</blockquote>");
    else out.push("<p>" + inline(line) + "</p>");
  }
  closeList();
  return out.join("");
};

/** Répare à l'affichage les anciens HTML qui contiennent encore des puces en texte brut. */
const normalizeLegacyEmailHtml = (html: string) => {
  if (typeof DOMParser === "undefined" || !html) return html;
  try {
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const containers = [parsed.body, ...Array.from(parsed.body.querySelectorAll("div,section,article"))];
    for (const container of containers) {
      const children = Array.from(container.children);
      let currentList: HTMLOListElement | HTMLUListElement | null = null;
      let currentType: "ul" | "ol" | null = null;
      for (const child of children) {
        if (/^(UL|OL|TABLE|BLOCKQUOTE|PRE)$/i.test(child.tagName)) { currentList = null; currentType = null; continue; }
        if (!/^(P|DIV)$/i.test(child.tagName)) { currentList = null; currentType = null; continue; }
        const match = (child.textContent || "").trim().match(/^(?:([•●▪◦‣*-])|(\d{1,3}[.)]))\s+(.+)$/s);
        if (!match) { currentList = null; currentType = null; continue; }
        const type: "ul" | "ol" = match[2] ? "ol" : "ul";
        const walker = parsed.createTreeWalker(child, NodeFilter.SHOW_TEXT);
        const first = walker.nextNode();
        if (first) {
          const text = first.textContent || "";
          const marker = text.match(/^\s*(?:[•●▪◦‣*-]|\d{1,3}[.)])\s+/);
          if (marker) first.textContent = text.slice(marker[0].length);
        }
        const item = parsed.createElement("li");
        while (child.firstChild) item.appendChild(child.firstChild);
        if (currentType !== type || !currentList || currentList.parentElement !== container) {
          currentList = parsed.createElement(type);
          currentType = type;
          child.before(currentList);
        }
        currentList.appendChild(item);
        child.remove();
      }
    }
    return parsed.body.innerHTML;
  } catch { return html; }
};



const folders: { label: MailFolder; icon: typeof Inbox; count?: number }[] = [
  { label: "Boîte de réception", icon: Inbox },
  { label: "Messages envoyés", icon: Send },
  { label: "Brouillons", icon: PenLine },
  { label: "Favoris", icon: Star },
  { label: "Archives", icon: Archive },
  { label: "Corbeille", icon: Trash2 },
];


type MailContact = { name: string; email: string; avatarUrl?: string };
function RecipientField({ label, value, onChange, contacts, placeholder }: { label: string; value: string; onChange: (value: string) => void; contacts: MailContact[]; placeholder: string }) {
  const [draft, setDraft] = useState("");
  const [focused, setFocused] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const selected = value.split(/[;,]+/).map((part) => part.trim()).filter(Boolean);
  const emailPattern = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
  const suggestions = contacts.filter((contact) => {
    const q = draft.trim().toLowerCase();
    return q && (contact.name.toLowerCase().startsWith(q) || contact.email.toLowerCase().startsWith(q)) && !selected.some((item) => item.toLowerCase() === contact.email.toLowerCase());
  }).slice(0, 7);
  const add = (raw: string) => {
    const address = raw.trim().replace(/^.*<([^<>]+)>$/, "$1").trim();
    if (!address) return;
    if (!emailPattern.test(address)) return;
    if (selected.some((item) => item.toLowerCase() === address.toLowerCase())) { setDraft(""); return; }
    onChange([...selected, address].join(", "));
    setDraft("");
  };
  const commitDraft = () => {
    if (draft.trim()) add(draft);
  };
  return <div ref={wrapRef} className="relative flex min-w-0 flex-1 flex-wrap items-center gap-1.5 py-1">
    {selected.map((address) => {
      const contact = contacts.find((item) => item.email.toLowerCase() === address.toLowerCase());
      return <span key={address.toLowerCase()} className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#cbd8ce] bg-[#eef4ef] px-2 py-1 text-[11px] text-[#254a33]"><span className="max-w-[220px] truncate">{contact?.name && contact.name !== address ? contact.name + " · " : ""}{address}</span><button type="button" onClick={() => onChange(selected.filter((item) => item.toLowerCase() !== address.toLowerCase()).join(", "))} aria-label={"Retirer " + address} className="rounded-full px-1 text-[#567360] hover:bg-[#dce9df]">×</button></span>;
    })}
    <input value={draft} onFocus={() => setFocused(true)} onBlur={() => window.setTimeout(() => { commitDraft(); setFocused(false); }, 140)} onChange={(event) => { const raw = event.target.value; const pieces = raw.split(/[;,]/); if (pieces.length > 1) { pieces.slice(0, -1).forEach(add); setDraft(pieces[pieces.length - 1] || ""); } else setDraft(raw); }} onKeyDown={(event) => {
      if (event.key === "Enter" || (event.key === "Enter" && event.shiftKey)) { event.preventDefault(); if (draft.trim()) add(draft); }
      else if (event.key === "Backspace" && !draft && selected.length) onChange(selected.slice(0, -1).join(", "));
    }} placeholder={selected.length ? "Ajouter une adresse…" : placeholder} className="min-w-[150px] flex-1 border-0 bg-transparent px-1 py-1 text-xs outline-none shadow-none" />
    {focused && suggestions.length > 0 && <div className="relative mt-1 max-h-[min(45dvh,24rem)] w-full basis-full overflow-y-auto rounded-xl border border-[#cbd8ce] bg-white p-1 shadow-xl">{suggestions.map((contact) => <button key={contact.email} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => add(contact.email)} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-[#f0f5f1]">{contact.avatarUrl ? <img src={contact.avatarUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-7 w-7 shrink-0 rounded-full object-cover" /> : <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#e7efe8] text-[10px] font-semibold text-[#315b40]">{(contact.name || contact.email)[0]?.toUpperCase()}</span>}<span className="min-w-0"><span className="block truncate text-xs font-semibold text-[#263b2e]">{contact.name}</span><span className="block truncate text-[10px] text-slate-500">{contact.email}</span></span></button>)}</div>}
  </div>;
}

function MailWorkspace() {
  const [screen, setScreen] = useState<"login" | "workspace">("login");
  const [sessionCheckComplete, setSessionCheckComplete] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [folder, setFolder] = useState<MailFolder>("Boîte de réception");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [inboxCategory, setInboxCategory] = useState<InboxCategory>("Principal");
  const [messages, setMessages] = useState<MailItem[]>(initialMessages);
  const [sessionToken, setSessionToken] = useState("");
  const [mailLoading, setMailLoading] = useState(false);
  const [attachments, setAttachments] = useState<File[]>([]);
  const loginMail = useServerFn(mailLogin);
  const listMail = useServerFn(mailList);
  const sendMail = useServerFn(mailSend);
  const setMailFlags = useServerFn(mailSetFlags);
  const moveMail = useServerFn(mailMove);
  const saveMailDraft = useServerFn(mailSaveDraft);
  const deleteMailDraft = useServerFn(mailDeleteDraft);
  const loadMailContacts = useServerFn(mailContacts);
  const [mailContactsList, setMailContactsList] = useState<MailContact[]>([]);
  const previousUids = useRef<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [messageListWidth, setMessageListWidth] = useState(() => {
    try {
      const saved = Number(localStorage.getItem("ltmail-message-list-width"));
      return Number.isFinite(saved) && saved >= 180 ? saved : 340;
    } catch { return 340; }
  });
  const [messageListCollapsed, setMessageListCollapsed] = useState(() => {
    try { return localStorage.getItem("ltmail-message-list-collapsed") === "true"; } catch { return false; }
  });
  const splitPaneRef = useRef<HTMLDivElement>(null);
  const splitDragging = useRef(false);
  const resizeMessageList = (clientX: number) => {
    const bounds = splitPaneRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const requestedWidth = clientX - bounds.left;
    if (requestedWidth <= 48) {
      setMessageListCollapsed(true);
      return;
    }
    setMessageListCollapsed(false);
    // Pas de plafond fixe : la liste peut prendre toute la place disponible
    // en préservant seulement une largeur minimale pour le message ouvert.
    const maxWidth = Math.max(180, bounds.width - 320);
    setMessageListWidth(Math.max(180, Math.min(maxWidth, requestedWidth)));
  };
  useEffect(() => {
    try {
      localStorage.setItem("ltmail-message-list-width", String(messageListWidth));
      localStorage.setItem("ltmail-message-list-collapsed", String(messageListCollapsed));
    } catch { /* Stockage local indisponible. */ }
  }, [messageListWidth, messageListCollapsed]);
  const [query, setQuery] = useState("");
  const [compose, setCompose] = useState(false);
  const [composeTo, setComposeTo] = useState("");
  const [composeCc, setComposeCc] = useState("");
  const [composeBcc, setComposeBcc] = useState("");
  const [composeInReplyTo, setComposeInReplyTo] = useState("");
  const [composeReferences, setComposeReferences] = useState("");
  const [composeMode, setComposeMode] = useState<"new" | "reply" | "forward" | "share">("new");
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const editorRef = useRef<HTMLDivElement>(null);
  const editorSelection = useRef<Range | null>(null);
  const activeDraftUid = useRef<number | null>(null);
  const draftSaving = useRef(false);
  const draftSavePending = useRef(false);
  const [notice, setNotice] = useState("");
  const [notificationSettingsOpen, setNotificationSettingsOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [desktopNotifications, setDesktopNotifications] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState(typeof Notification !== "undefined" ? Notification.permission : "unsupported");
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const lastNotice = useRef({ message: "", at: 0 });
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [profile, setProfile] = useState({ firstName: "", lastName: "", role: "", phone: "", email: "", photo: "" });
  const [signatureText, setSignatureText] = useState("");
  const [signatureSaved, setSignatureSaved] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!sidebarOpen) return;
    const closeOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!sidebarRef.current?.contains(target) && !menuButtonRef.current?.contains(target)) setSidebarOpen(false);
    };
    document.addEventListener("mousedown", closeOutside);
    return () => document.removeEventListener("mousedown", closeOutside);
  }, [sidebarOpen]);

  const activeMail = useMemo(() => messages.find((m) => m.id === selected) ?? null, [messages, selected]);
  const visibleMessages = useMemo(() => messages.filter((m) => m.folder === folder || (folder === "Favoris" && m.starred)).filter((m) => folder !== "Boîte de réception" || classifyInboxMessage(m) === inboxCategory).filter((m) => [m.from, m.email, m.subject, m.preview].join(" ").toLowerCase().includes(query.toLowerCase())).sort((a, b) => sortOrder === "newest" ? (b.sortDate || 0) - (a.sortDate || 0) : (a.sortDate || 0) - (b.sortDate || 0)), [messages, folder, inboxCategory, query, sortOrder]);
  const inboxCategoryCounts = useMemo(() => Object.fromEntries(inboxCategories.map((category) => [category, messages.filter((message) => message.folder === "Boîte de réception" && classifyInboxMessage(message) === category).length])) as Record<InboxCategory, number>, [messages]);

  const playNotificationSound = () => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const AudioContextClass = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const audio = audioContextRef.current || (audioContextRef.current = new AudioContextClass());
      const play = () => {
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(880, audio.currentTime);
        oscillator.frequency.setValueAtTime(660, audio.currentTime + 0.13);
        gain.gain.setValueAtTime(0.0001, audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.16, audio.currentTime + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.42);
        oscillator.connect(gain); gain.connect(audio.destination);
        oscillator.start(); oscillator.stop(audio.currentTime + 0.44);
      };
      if (audio.state === "running") play();
      else void audio.resume().then(() => { if (audio.state === "running") play(); }).catch(() => undefined);
    } catch { /* Browser storage or notification APIs may be unavailable. */ }
  };
  const pushNotification = (message: string) => {
    const now = Date.now();
    if (lastNotice.current.message === message && now - lastNotice.current.at < 4500) return;
    lastNotice.current = { message, at: now };
    setNotice(message);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 4500);
    if (desktopNotifications && typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) {
      new Notification("LT Mail", { body: message, icon: "/favicon.png", tag: "ltmail-status" });
    }
  };
  useEffect(() => {
    const unlockAudio = () => {
      if (!soundEnabled || typeof window === "undefined") return;
      try {
        const AudioContextClass = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioContextClass) return;
        const audio = audioContextRef.current || (audioContextRef.current = new AudioContextClass());
        if (audio.state === "suspended") void audio.resume().catch(() => undefined);
      } catch { /* Browser storage or session data may be unavailable. */ }
    };
    window.addEventListener("pointerdown", unlockAudio, { passive: true });
    window.addEventListener("keydown", unlockAudio);
    return () => { window.removeEventListener("pointerdown", unlockAudio); window.removeEventListener("keydown", unlockAudio); };
  }, [soundEnabled]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("ltmail-notification-settings") || "{}");
      if (typeof saved.soundEnabled === "boolean") setSoundEnabled(saved.soundEnabled);
      if (typeof saved.desktopNotifications === "boolean") setDesktopNotifications(saved.desktopNotifications);
    } catch { /* Browser storage or session data may be unavailable. */ }
    if (typeof Notification !== "undefined") setNotificationPermission(Notification.permission);
  }, []);
  useEffect(() => {
    try { localStorage.setItem("ltmail-notification-settings", JSON.stringify({ soundEnabled, desktopNotifications })); } catch { /* Browser storage or session data may be unavailable. */ }
  }, [soundEnabled, desktopNotifications]);
  const enableDesktopNotifications = async () => {
    if (typeof Notification === "undefined") { pushNotification("Les notifications du navigateur ne sont pas prises en charge."); return; }
    const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    setNotificationPermission(permission);
    if (permission === "granted") { setDesktopNotifications(true); pushNotification("Notifications du navigateur activées."); }
    else { setDesktopNotifications(false); pushNotification("Autorisation refusée. Modifiez-la dans les réglages du navigateur."); }
  };

  const openWorkspace = async () => {
    setMailLoading(true);
    try {
      const result = await loginMail({ data: { email, password } });
      setSessionToken(result.token);
      let sessionPersisted = true;
      try { localStorage.setItem("ltmail-session", JSON.stringify({ token: result.token, email: result.email })); }
      catch { sessionPersisted = false; }
      setEmail(result.email);
      setProfile((p) => ({ ...p, email: result.email }));
      setPassword("");
      setScreen("workspace");
      void loadMailContacts({ data: { token: result.token } }).then((data) => setMailContactsList(data.contacts)).catch(() => undefined);
      if (!sessionPersisted) {
        pushNotification("Connexion réussie, mais le navigateur bloque le stockage local : vous devrez vous reconnecter après fermeture de cette page.");
      } else if (result.smtpOk === false) {
        pushNotification("Réception connectée. Envoi indisponible : " + (result.smtpMessage || "vérifiez les paramètres SMTP."));
      } else {
        pushNotification("Connexion à votre boîte professionnelle réussie. Session conservée sur cet appareil.");
      }
    } catch (error) {
      const message = error instanceof Error && error.message.trim()
        ? error.message
        : "Une erreur inattendue empêche la connexion à votre boîte professionnelle.";
      pushNotification(message);
    } finally { setMailLoading(false); }
  };
  useEffect(() => {
    let active = true;
    let hasSavedSession = false;
    try {
      const saved = JSON.parse(localStorage.getItem("ltmail-session") || "null");
      if (saved?.token && saved?.email) {
        hasSavedSession = true;
        setMailLoading(true);
        setEmail(saved.email);
        setSessionToken(saved.token);
        setScreen("workspace");
        setSessionCheckComplete(true);
        void listMail({ data: { token: saved.token, folder: "Boîte de réception" } }).then((result) => {
          if (!active) return;
          setMessages(result.messages.map((item) => ({ ...item, id: `${item.folder}:${item.id}`, uid: item.id, date: new Date(item.date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }), sortDate: new Date(item.date).getTime(), initials: (item.from || "?").split(/\s+/).slice(0,2).map((v) => v[0] || "").join("").toUpperCase(), color: "bg-[#e8efe9] text-[#315b40]" })) as MailItem[]);
          setScreen("workspace");
          void loadMailContacts({ data: { token: saved.token } }).then((data) => setMailContactsList(data.contacts)).catch(() => undefined);
        }).catch((error) => {
          if (!active) return;
          const message = error instanceof Error ? error.message : "Boîte momentanément inaccessible.";
          // Un jeton illisible ou chiffré avec une ancienne clé doit être renouvelé.
          // Les erreurs réseau/IMAP temporaires, elles, ne déconnectent pas l'utilisateur.
          if (/session expirée|session invalide/i.test(message)) {
            try { localStorage.removeItem("ltmail-session"); } catch { /* Stockage local indisponible. */ }
            setSessionToken("");
            setMessages([]);
            setScreen("login");
            pushNotification("Votre session a expiré. Reconnectez-vous pour continuer.");
          } else {
            setScreen("workspace");
            pushNotification(message || "Boîte momentanément inaccessible. Votre session reste active.");
          }
        }).finally(() => {
          if (active) {
            setMailLoading(false);
            setSessionCheckComplete(true);
          }
        });
      }
    } catch {
      // Keep the stored value for diagnosis; a new successful login can replace it.
      pushNotification("La session locale est illisible. Reconnectez-vous pour la remplacer.");
    }
    if (!hasSavedSession) setSessionCheckComplete(true);
    return () => { active = false; };
  }, []);
  const logoutMail = () => {
    try { localStorage.removeItem("ltmail-session"); } catch { /* Browser storage or session data may be unavailable. */ }
    setSessionToken(""); setMessages([]); setSelected(null); setScreen("login"); setPassword(""); setCompose(false);
    pushNotification("Vous êtes déconnecté de LT Mail.");
  };

  useEffect(() => {
    if (screen !== "workspace" || !sessionToken) return;
    let active = true;
    const sync = async (notify = false) => {
      try {
        const requestedFolder = folder;
        const result = await listMail({ data: { token: sessionToken, folder: requestedFolder } });
        if (!active) return;
        const next = result.messages.map((m) => ({
          ...m,
          id: `${m.folder}:${m.id}`, uid: m.id,
          date: new Date(m.date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }), sortDate: new Date(m.date).getTime(),
          initials: (m.from || "?").split(/\s+/).slice(0, 2).map((v) => v[0] || "").join("").toUpperCase(),
          color: "bg-[#e8efe9] text-[#315b40]",
        })) as MailItem[];
        const old = previousUids.current;
        if (notify && folder === "Boîte de réception" && old.length) {
          const fresh = next.filter((m) => !old.includes(m.id));
          if (fresh.length) { playNotificationSound(); pushNotification(fresh.length === 1 ? "Nouveau message reçu." : `${fresh.length} nouveaux messages reçus.`); }
        }
        previousUids.current = next.map((m) => m.id);
        setMessages(next);
      } catch (error) {
        if (active && !notify) pushNotification(error instanceof Error ? error.message : "Synchronisation impossible.");
      }
    };
    void sync(false);
    const timer = window.setInterval(() => { void sync(true); }, 45_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [screen, sessionToken, folder]);

  const updateProfile = (key: keyof typeof profile, value: string) => setProfile((p) => ({ ...p, [key]: value }));
  const generateSignature = () => {
    const fullName = [profile.firstName.trim(), profile.lastName.trim()].filter(Boolean).join(" ");
    const lines = [fullName, profile.role, profile.phone, profile.email || email, "LIGHT TERRA GROUP SARL"];
    setSignatureText(lines.filter(Boolean).join("\n"));
    setSignatureSaved(false);
  };
  const saveSignature = () => {
    setSignatureSaved(true);
    try { localStorage.setItem(`ltmail-signature:${email}`, signatureText); localStorage.setItem(`ltmail-profile:${email}`, JSON.stringify(profile)); } catch { /* Browser storage or session data may be unavailable. */ }
    pushNotification("Signature enregistrée sur cet appareil.");
  };
  useEffect(() => { try { setSignatureText(localStorage.getItem(`ltmail-signature:${email}`) || ""); const saved = localStorage.getItem(`ltmail-profile:${email}`); if (saved) setProfile((p) => ({ ...p, ...JSON.parse(saved), email })); } catch { /* Browser storage or session data may be unavailable. */ } }, [email]);
  const toggleStar = async (id: string) => {
    const item = messages.find((m) => m.id === id); if (!item) return;
    try {
      await setMailFlags({ data: { token: sessionToken, folder: item.folder, uid: item.uid, action: item.starred ? "unstar" : "star" } });
      setMessages((list) => list.map((m) => m.id === id ? { ...m, starred: !m.starred } : m));
    } catch (error) { pushNotification(error instanceof Error ? error.message : "Action impossible."); }
  };
  const markRead = async (id: string) => {
    const item = messages.find((m) => m.id === id); if (!item || !item.unread) return;
    try {
      await setMailFlags({ data: { token: sessionToken, folder: item.folder, uid: item.uid, action: "read" } });
      setMessages((list) => list.map((m) => m.id === id ? { ...m, unread: false } : m));
    } catch (error) { pushNotification(error instanceof Error ? error.message : "Impossible de marquer le message comme lu."); }
  };
  const moveTo = async (id: string, destination: MailFolder) => {
    const item = messages.find((m) => m.id === id); if (!item) return;
    try {
      await moveMail({ data: { token: sessionToken, folder: item.folder, uid: item.uid, destination } });
      setMessages((list) => list.filter((m) => m.id !== id)); setSelected(null);
      pushNotification(destination === "Archives" ? "Message archivé." : "Message déplacé dans la corbeille.");
    } catch (error) { pushNotification(error instanceof Error ? error.message : "Déplacement impossible."); }
  };
  const resetComposer = () => {
    activeDraftUid.current = null;
    setComposeMode("new"); setComposeTo(""); setComposeCc(""); setComposeBcc("");
    setComposeSubject(""); setComposeBody(""); setComposeInReplyTo(""); setComposeReferences("");
    setShowCcBcc(false); setAttachments([]);
    if (editorRef.current) editorRef.current.innerHTML = "";
  };
  const persistComposerDraft = async () => {
    if (!sessionToken || composeMode === "share" || !compose) return;
    if (draftSaving.current) { draftSavePending.current = true; return; }
    const body = editorRef.current?.innerHTML || composeBody;
    const plain = body.replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/gi, " ").trim();
    if (!composeTo.trim() && !composeCc.trim() && !composeBcc.trim() && !composeSubject.trim() && !plain) return;
    draftSaving.current = true;
    try {
      const result = await saveMailDraft({ data: {
        token: sessionToken, to: composeTo, cc: composeCc, bcc: composeBcc,
        subject: composeSubject, body,
        replaceUid: activeDraftUid.current || undefined,
      } });
      if (result.uid) {
        activeDraftUid.current = result.uid;
        try {
          const key = "ltmail-compose-draft:" + email.toLowerCase();
          const snapshot = JSON.parse(localStorage.getItem(key) || "null");
          if (snapshot) localStorage.setItem(key, JSON.stringify({ ...snapshot, draftUid: result.uid }));
        } catch { /* La copie locale n'est qu'une sauvegarde complémentaire. */ }
      }
    } catch (error) {
      pushNotification(error instanceof Error ? "Brouillon non sauvegardé : " + error.message : "Impossible de sauvegarder le brouillon.");
    } finally {
      draftSaving.current = false;
      if (draftSavePending.current) {
        draftSavePending.current = false;
        window.setTimeout(() => { void persistComposerDraft(); }, 250);
      }
    }
  };
  const closeComposer = async (save = true) => {
    if (save && composeMode !== "share") {
      while (draftSaving.current) await new Promise((resolve) => window.setTimeout(resolve, 50));
      await persistComposerDraft();
    }
    try { localStorage.removeItem("ltmail-compose-draft:" + email.toLowerCase()); } catch { /* Stockage local indisponible. */ }
    setCompose(false); resetComposer();
  };
  const startNewMessage = async () => {
    resetComposer();
    let restored = false;
    try {
      const local = JSON.parse(localStorage.getItem("ltmail-compose-draft:" + email.toLowerCase()) || "null");
      if (local && (local.to || local.cc || local.bcc || local.subject || local.body)) {
        setComposeTo(local.to || ""); setComposeCc(local.cc || ""); setComposeBcc(local.bcc || "");
        setComposeSubject(local.subject || ""); setComposeBody(local.body || "");
        setComposeMode(local.mode === "reply" || local.mode === "forward" ? local.mode : "new");
        setComposeInReplyTo(local.inReplyTo || ""); setComposeReferences(local.references || "");
        activeDraftUid.current = Number(local.draftUid) || null;
        restored = true;
      }
    } catch { /* Ignore un brouillon local illisible et tenter la boîte serveur. */ }
    if (!restored) {
      try {
        const result = await listMail({ data: { token: sessionToken, folder: "Brouillons" } });
        const draft = result.messages[0];
        if (draft) {
          activeDraftUid.current = Number(draft.id);
          setComposeTo((draft.to || []).map((item) => item.email).join(", "));
          setComposeCc((draft.cc || []).map((item) => item.email).join(", "));
          setComposeBcc((draft.bcc || []).map((item) => item.email).join(", "));
          setComposeSubject(draft.subject === "(Sans objet)" ? "" : draft.subject);
          setComposeBody(draft.html || draft.text || "");
          restored = true;
        }
      } catch { /* Une boîte Brouillons vide ouvre un message vierge. */ }
    }
    if (!restored) resetComposer();
    setCompose(true);
  };

  const submitMessage = async () => {
    if (!composeTo.trim()) { pushNotification("Indiquez au moins un destinataire."); return; }
    if (attachments.reduce((sum, file) => sum + file.size, 0) > 3 * 1024 * 1024) { pushNotification("Les pièces jointes ne doivent pas dépasser 3 Mo au total."); return; }
    setMailLoading(true);
    try {
      const files = await Promise.all(attachments.map(async (file) => {
        const buffer = new Uint8Array(await file.arrayBuffer()); let binary = "";
        for (let i = 0; i < buffer.length; i += 0x8000) binary += String.fromCharCode(...buffer.subarray(i, i + 0x8000));
        return { filename: file.name, contentType: file.type || "application/octet-stream", content: btoa(binary) };
      }));
      if (composeMode !== "share" && signatureText.trim() && !profile.photo.startsWith("data:image/")) { pushNotification("Ajoutez votre photo de profil pour inclure la signature complète."); setSignatureOpen(true); setMailLoading(false); return; }
      const result = await sendMail({ data: { token: sessionToken, to: composeTo, cc: composeMode === "share" ? undefined : composeCc, bcc: composeMode === "share" ? undefined : composeBcc, subject: composeSubject, inReplyTo: composeInReplyTo || undefined, references: composeReferences || undefined, body: composeBody, signature: composeMode === "share" ? "" : signatureText, senderName: composeMode === "share" ? undefined : ([profile.firstName.trim(), profile.lastName.trim()].filter(Boolean).join(" ") || undefined), signaturePhoto: composeMode === "share" ? undefined : (profile.photo.startsWith("data:image/") ? profile.photo : undefined), attachments: files } });
      pushNotification(result.message);
      if (activeDraftUid.current) await deleteMailDraft({ data: { token: sessionToken, uid: activeDraftUid.current } }).catch(() => undefined);
      try { localStorage.removeItem("ltmail-compose-draft:" + email.toLowerCase()); } catch { /* Stockage local indisponible. */ }
      await closeComposer(false); setSelected(null); setMessages([]); previousUids.current = [];
      setFolder("Messages envoyés");
      void loadMailContacts({ data: { token: sessionToken } }).then((data) => setMailContactsList(data.contacts)).catch(() => undefined);
      const sentResult = await listMail({ data: { token: sessionToken, folder: "Messages envoyés" } });
      setMessages(sentResult.messages.map((item) => ({ ...item, id: `${item.folder}:${item.id}`, uid: item.id, date: new Date(item.date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }), sortDate: new Date(item.date).getTime(), initials: (item.from || "?").split(/\s+/).slice(0, 2).map((value) => value[0] || "").join("").toUpperCase(), color: "bg-[#e8efe9] text-[#315b40]" })) as MailItem[]);
    } catch (error) { pushNotification(error instanceof Error ? error.message : "L’envoi du message a échoué."); }
    finally { setMailLoading(false); }
  };

  useEffect(() => { if (compose && editorRef.current && editorRef.current.innerHTML !== composeBody) editorRef.current.innerHTML = composeBody || ""; }, [compose, composeBody]);
  useEffect(() => {
    if (!compose || composeMode === "share") return;
    const timer = window.setTimeout(() => { void persistComposerDraft(); }, 1200);
    return () => window.clearTimeout(timer);
  }, [compose, composeMode, composeTo, composeCc, composeBcc, composeSubject, composeBody]);
  useEffect(() => {
    if (!compose || composeMode === "share" || !email) return;
    // Sauvegarde locale synchrone à chaque modification : elle survit à une fermeture brutale
    // avant que la requête IMAP asynchrone ait le temps de terminer.
    try {
      localStorage.setItem("ltmail-compose-draft:" + email.toLowerCase(), JSON.stringify({
        to: composeTo, cc: composeCc, bcc: composeBcc, subject: composeSubject,
        body: editorRef.current?.innerHTML || composeBody,
        draftUid: activeDraftUid.current || undefined,
        mode: composeMode, inReplyTo: composeInReplyTo, references: composeReferences,
        updatedAt: Date.now(),
      }));
    } catch { /* Le brouillon serveur reste la sauvegarde secondaire. */ }
  }, [compose, composeMode, composeTo, composeCc, composeBcc, composeSubject, composeBody, composeInReplyTo, composeReferences, email]);

  const startReply = (forward = false, replyAll = false) => {
    if (!activeMail) return;
    const ownAddress = email.toLowerCase();
    const senderIsMe = activeMail.email.toLowerCase() === ownAddress;
    const originalTo = (activeMail.to || []).map((recipient) => recipient.email).filter((address) => address && address.toLowerCase() !== ownAddress);
    const originalCc = (activeMail.cc || []).map((recipient) => recipient.email).filter((address) => address && address.toLowerCase() !== ownAddress);
    const unique = (items: string[]) => [...new Map(items.filter(Boolean).map((item) => [item.toLowerCase(), item])).values()];
    const replyTo = senderIsMe ? originalTo : [activeMail.replyTo?.[0]?.email || activeMail.email];
    const replyCc = replyAll ? unique([...(senderIsMe ? [] : originalTo), ...originalCc]).filter((address) => !replyTo.some((to) => to.toLowerCase() === address.toLowerCase())) : [];
    const originalBody = activeMail.text || activeMail.preview || "Contenu du message indisponible.";
    const quotedHeader = "Le " + activeMail.date + ", " + activeMail.from + " <" + activeMail.email + "> a écrit :";
    const forwardHeader = "<p><strong>Message transféré</strong></p><p>De : " + escapeReplyHtml(activeMail.from) + " &lt;" + escapeReplyHtml(activeMail.email) + "&gt;<br>À : " + escapeReplyHtml((activeMail.to || []).map((r) => r.email).join(", ")) + "<br>Date : " + escapeReplyHtml(activeMail.date) + "<br>Objet : " + escapeReplyHtml(activeMail.subject) + "</p>";
    setComposeMode(forward ? "forward" : "reply");
    setComposeInReplyTo(forward ? "" : (activeMail.messageId || ""));
    setComposeReferences(forward ? "" : [activeMail.references, activeMail.messageId].filter(Boolean).join(" "));
    setComposeTo(forward ? "" : unique(replyTo).join(", "));
    setComposeCc(forward ? "" : replyCc.join(", "));
    setComposeBcc("");
    setShowCcBcc(Boolean(replyAll && replyCc.length));
    setComposeSubject((forward ? "Tr : " : "Re : ") + activeMail.subject.replace(/^(re|tr|fw|fwd)\s*:\s*/i, ""));
    setComposeBody(forward
      ? "<p><br></p>" + forwardHeader + "<blockquote style='border-left:3px solid #cbd8ce;margin:12px 0;padding-left:14px'>" + quoteReplyHtml(originalBody) + "</blockquote>"
      : "<p><br></p><p>" + escapeReplyHtml(quotedHeader) + "</p><blockquote style='border-left:3px solid #cbd8ce;margin:8px 0;padding-left:14px;color:#53645a'>" + quoteReplyHtml(originalBody) + "</blockquote>");
    setCompose(true);
  };

  const startShare = () => {
    if (!activeMail) return;
    resetComposer();
    setComposeMode("share");
    setComposeSubject(activeMail.subject || "(Sans objet)");
    setComposeBody(activeMail.html || activeMail.text || activeMail.preview || "");
    setCompose(true);
  };

  if (!sessionCheckComplete) return (
    <CommShell active="mail"><main className="ltmail grid min-h-dvh place-items-center bg-[#f4f6f3] px-4 text-[#172c23]">
      <div className="flex items-center gap-3 rounded-2xl border border-[#dce7dd] bg-white px-5 py-4 shadow-sm">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#d9bf78] border-t-[#24543b]" />
        <span className="text-sm font-medium">Restauration de votre session LT Mail…</span>
      </div>
    </main></CommShell>
  );

  if (screen === "login") return (
    <CommShell active="mail"><main className="ltmail h-dvh overflow-hidden bg-[#f4f6f3] text-[#172c23]">
      <div className="grid h-full min-h-0 lg:grid-cols-[1.05fr_.95fr]">
        <section className="relative hidden min-h-0 overflow-hidden bg-[#102b20] p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "linear-gradient(135deg, transparent 45%, rgba(218,190,112,.35)), url('/media/mail-workspace.jpg')", backgroundSize: "cover", backgroundPosition: "center" }} />
          <div className="absolute -right-32 top-20 h-[34rem] w-[34rem] rounded-full border border-white/10" />
          <div className="absolute -right-12 top-40 h-[25rem] w-[25rem] rounded-full border border-white/10" />
          <a href="/" className="relative z-10 flex items-center gap-3">
            <img src="/favicon.png" alt="LT GROUP" className="h-12 w-12 rounded-xl bg-white object-contain p-1.5" />
            <span><strong className="block text-sm tracking-[.2em]">LT GROUP</strong><small className="text-[10px] tracking-[.18em] text-white/55">LIGHT TERRA GROUP SARL</small></span>
          </a>
          <div className="relative z-10 mx-auto w-full max-w-xl text-center">
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[10px] uppercase tracking-[.2em] text-[#e0c77d]"><span className="h-1.5 w-1.5 rounded-full bg-[#e0c77d]" /> Espace de communication</span>
            <h1 className="text-5xl font-semibold leading-[1.08] tracking-tight xl:text-6xl">Votre travail.<br /><span className="text-[#d9bf78]">Vos échanges.</span><br />Un seul espace.</h1>
            <p className="mx-auto mt-4 max-w-md text-center text-sm leading-6 text-white/65">Une messagerie professionnelle pensée pour les équipes LT GROUP : claire, confidentielle et accessible sur tous vos appareils.</p>
            <div className="mt-6 flex items-center justify-center gap-6 text-[11px] text-white/55"><span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#d9bf78]" /> Accès personnel</span><span className="flex items-center gap-2"><Smartphone className="h-4 w-4 text-[#d9bf78]" /> Multi-appareils</span></div>
          </div>
          <div className="relative z-10 text-center text-[10px] leading-5 tracking-wide text-white/35"><p>© {new Date().getFullYear()} LIGHT TERRA GROUP SARL · Abidjan, Côte d’Ivoire</p><p>Conçu par <a href="https://ikoffi.agricapital.ci" target="_blank" rel="noopener noreferrer" className="font-semibold text-white/55 transition hover:text-white hover:underline">IKOFFI_Digital</a> · <a href="https://wa.me/2250759566087" target="_blank" rel="noopener noreferrer" className="transition hover:underline">+225 07 59 56 60 87</a></p></div>
        </section>
        <section className="flex h-full min-h-0 items-center justify-center overflow-hidden px-4 py-3 sm:px-8">
          <div className="w-full max-w-md rounded-3xl border border-[#dce7dd] bg-white/95 p-5 shadow-2xl shadow-[#173b2b]/10 sm:p-7">
            <a href="/" className="mb-4 flex items-center gap-2 text-xs font-semibold text-slate-500 lg:hidden"><img src="/favicon.png" className="h-8 w-8 rounded-lg object-contain" alt="LT GROUP" /> LT GROUP <span className="font-normal">/ LT Mail</span></a>
            <div className="relative mb-4 isolate">
              <div aria-hidden="true" className="pointer-events-none absolute -right-2 -top-7 z-0 grid h-28 w-28 place-items-center rounded-full bg-[#e6eee8]/75 text-[#1d5b3c]/35">
                <Mail className="h-14 w-14" />
              </div>
              <div className="relative z-10">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-[.2em] text-[#9b7d35]">LT MAIL · ESPACE PRIVÉ</p>
                <h2 className="text-2xl font-semibold tracking-tight">Bon retour parmi nous.</h2>
                <p className="mt-1 max-w-[85%] text-xs leading-5 text-slate-600">Connectez-vous avec votre adresse professionnelle LT GROUP.</p>
              </div>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); void openWorkspace(); }} className="space-y-3">
              <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-700">Adresse e-mail</span><span className="relative block"><AtSign className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="prenom.nom@ltgroup-ci.com" className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none transition focus:border-[#427b58] focus:ring-4 focus:ring-[#427b58]/10" /></span></label>
              <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-700">Mot de passe</span><span className="relative block"><input type={showPassword ? "text" : "password"} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Votre mot de passe" className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 pr-12 text-sm outline-none transition focus:border-[#427b58] focus:ring-4 focus:ring-[#427b58]/10" /><button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Afficher ou masquer le mot de passe">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></span></label>
              <button type="submit" disabled={mailLoading} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#173b2b] text-sm font-semibold text-white shadow-lg shadow-[#173b2b]/15 transition hover:-translate-y-0.5 hover:bg-[#24543b] disabled:opacity-60">{mailLoading ? "Vérification de la boîte…" : "Se connecter"} <ArrowRight className="h-4 w-4" /></button>
            </form>
            {notice && <div role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] leading-5 text-rose-800">{notice}</div>}
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#e6eee7] bg-[#f7faf7] px-3 py-2.5"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#39744e]" /><span className="text-[10px] leading-4 text-slate-500">Connexion sécurisée à votre boîte professionnelle. Vos identifiants ne sont pas enregistrés en clair.</span></div>
            
          </div>
        </section>
      </div>
    </main></CommShell>
  );

  return (
    <CommShell active="mail"><main className="ltmail h-dvh overflow-hidden bg-[#f5f7f5] text-[#1c2e25]">
      <style>{`.ltmail input:not([type=checkbox]):not([type=file]),.ltmail textarea,.ltmail select{border:1px solid #cbd5cf!important;background-color:#fff!important;color:#172c23!important;box-shadow:0 1px 2px rgba(16,43,32,.04)}.ltmail input::placeholder,.ltmail textarea::placeholder{color:#84928a!important}.ltmail input:focus,.ltmail textarea:focus,.ltmail select:focus{border-color:#39744e!important;outline:0;box-shadow:0 0 0 3px rgba(57,116,78,.13)!important}.ltmail label{color:#34483d}`}</style>
      <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-[#e7ebe7] bg-white/95 px-3 py-2 backdrop-blur-xl sm:px-6 sm:py-0">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button type="button" onClick={() => setSidebarCollapsed((value) => !value)} className="hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:grid" title={sidebarCollapsed ? "Déployer le menu" : "Replier le menu"} aria-label={sidebarCollapsed ? "Déployer le menu" : "Replier le menu"}><Menu className="h-5 w-5" /></button>
          <button ref={menuButtonRef} onClick={() => setSidebarOpen(!sidebarOpen)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"><Menu className="h-5 w-5" /></button>
          <a href="/" className="flex shrink-0 items-center gap-2.5"><img src="/favicon.png" alt="LT GROUP" className="h-9 w-9 rounded-lg object-contain" /><span className="hidden sm:block"><strong className="block text-xs tracking-[.14em]">LT MAIL</strong><small className="text-[9px] text-slate-400">LIGHT TERRA GROUP</small></span></a>
          <div className="mx-2 hidden h-7 w-px bg-slate-200 sm:block" />
          <div className="relative hidden w-[min(34vw,430px)] md:block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher dans les messages…" className="h-10 w-full rounded-xl bg-[#f3f6f3] pl-9 pr-4 text-xs outline-none ring-1 ring-transparent focus:bg-white focus:ring-[#b9cbbd]" /></div>
        </div>
        <nav aria-label="Modules de communication" className="order-3 flex w-full max-w-full shrink-0 flex-nowrap items-center justify-between gap-0 overflow-hidden rounded-xl border border-[#dce7dd] bg-white/90 p-1 shadow-sm sm:order-none sm:w-auto sm:justify-center sm:gap-1">          <a href="/mail" title="Mail" aria-label="Mail" className="group relative flex min-w-0 flex-1 items-center justify-center gap-1.5 overflow-hidden rounded-lg bg-[#eaf2ec] px-1.5 py-2 text-[10px] font-bold text-[#24543b] shadow-sm transition-all duration-200 hover:bg-[#edf3ee] sm:flex-none sm:px-3 sm:text-[11px]"><span className="absolute inset-x-2 top-0 h-0.5 rounded-full bg-[#c4a65f]"/><Mail className="h-4 w-4 shrink-0 transition-transform group-hover:scale-110"/><span className="hidden sm:inline">Mail</span><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500"/></a>
          <a href="/agenda" title="Agenda" aria-label="Agenda" className="group flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-[10px] font-semibold text-slate-600 transition-all hover:bg-[#edf3ee] sm:flex-none sm:px-3 sm:text-[11px]"><CalendarDays className="h-4 w-4 shrink-0 text-[#b0924e]"/><span className="hidden sm:inline">Agenda</span></a>
          <a href="/reunion" title="Visio" aria-label="Visio" className="group flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-[10px] font-semibold text-slate-600 transition-all hover:bg-[#f5f0e4] sm:flex-none sm:px-3 sm:text-[11px]"><Video className="h-4 w-4 shrink-0 text-[#b0924e]"/><span className="hidden sm:inline">Visio</span></a>
          <a href="/workspace" title="Espace de travail" aria-label="Espace de travail" className="group flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-[10px] font-semibold text-slate-600 transition-all hover:bg-blue-50 hover:text-blue-700 sm:flex-none sm:px-3 sm:text-[11px]"><BriefcaseBusiness className="h-4 w-4 shrink-0"/><span className="hidden sm:inline">Espace de travail</span></a>
          <a href="/drive" title="Drive" aria-label="Drive" className="group flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-[10px] font-semibold text-slate-600 transition-all hover:bg-amber-50 hover:text-amber-700 sm:flex-none sm:px-3 sm:text-[11px]"><HardDrive className="h-4 w-4 shrink-0"/><span className="hidden sm:inline">Drive</span></a>
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <button onClick={() => setNotificationSettingsOpen(true)} className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50" title="Réglages des notifications"><Bell className="h-4 w-4" /><span className="hidden lg:inline">Notifications</span></button>
          <button onClick={() => setSignatureOpen(true)} className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 md:flex"><Signature className="h-4 w-4" /> Ma signature</button>
          <button onClick={() => setShowProfile(!showProfile)} className="flex items-center gap-2 rounded-full p-1 hover:bg-slate-100"><span className="grid h-8 w-8 place-items-center overflow-hidden rounded-full bg-[#dce9df] text-[11px] font-bold text-[#24543b]">{profile.photo ? <img src={profile.photo} className="h-full w-full object-cover" /> : (profile.firstName[0] || email[0] || "L").toUpperCase()}</span><ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 sm:block" /></button>
          {showProfile && <div className="absolute right-4 top-14 z-40 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-xl"><p className="text-xs font-semibold">{[profile.firstName, profile.lastName].filter(Boolean).join(" ") || "Votre espace LT GROUP"}</p><p className="mt-1 truncate text-[11px] text-slate-500">{email || "Adresse non renseignée"}</p><button onClick={() => { setShowProfile(false); setProfileOpen(true); }} className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs hover:bg-slate-50"><UserRound className="h-4 w-4" /> Mon profil</button><button onClick={() => { setShowProfile(false); setSignatureOpen(true); }} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs hover:bg-slate-50"><Signature className="h-4 w-4" /> Ma signature</button><button onClick={() => { try { localStorage.removeItem("ltmail-session"); } catch { /* Browser storage or session data may be unavailable. */ } setScreen("login"); setSessionToken(""); setMessages([]); previousUids.current = []; setProfile({ firstName: "", lastName: "", role: "", phone: "", email: "", photo: "" }); setSignatureText(""); setShowProfile(false); setEmail(""); setPassword(""); setSelected(null); setCompose(false); pushNotification("Vous êtes déconnecté de LT Mail."); }} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs text-rose-600 hover:bg-rose-50"><LogOut className="h-4 w-4" /> Déconnexion</button></div>}
        </div>
      </header>

      <div className="mx-auto flex h-[calc(100dvh-6.5rem)] min-h-0 max-w-[1700px] overflow-hidden sm:h-[calc(100dvh-4rem)]">
        <aside ref={sidebarRef} className={(sidebarOpen ? "fixed inset-x-0 top-[6.5rem] bottom-0 left-0 z-30 flex shadow-2xl " : "hidden ") + (sidebarCollapsed ? "w-[76px] px-2 py-4 " : "w-[250px] p-4 ") + "shrink-0 flex-col border-r border-[#e7ebe7] bg-[#fbfcfb] lg:static lg:flex lg:shadow-none"}>
          <button onClick={() => { startNewMessage(); setSidebarOpen(false); }} title="Nouveau message" className={"mb-6 flex h-11 items-center justify-center gap-2 rounded-xl bg-[#173b2b] text-xs font-semibold text-white shadow-md shadow-[#173b2b]/15 transition hover:bg-[#24543b] " + (sidebarCollapsed ? "w-full" : "w-full")}><MailPlus className="h-4 w-4 shrink-0" />{!sidebarCollapsed && "Nouveau message"}</button>
          {!sidebarCollapsed && <p className="mb-2 px-2 text-[9px] font-bold uppercase tracking-[.16em] text-slate-400">MESSAGERIE</p>}
          <nav className="space-y-1">
            {folders.map(({ label, icon: Icon, count }) => <button key={label} onClick={() => { setFolder(label); setSelected(null); previousUids.current = []; setSidebarOpen(false); }} className={"flex h-10 w-full items-center rounded-lg text-xs transition " + (sidebarCollapsed ? "justify-center px-1" : "justify-between px-3 ") + (folder === label ? "bg-[#eaf1eb] font-semibold text-[#24543b]" : "text-slate-600 hover:bg-slate-100")} title={label}><span className={"flex items-center " + (sidebarCollapsed ? "justify-center" : "gap-3")}><span className={"grid h-7 w-7 place-items-center rounded-lg " + (folder === label ? "bg-white text-[#24543b] shadow-sm" : "bg-[#f0f3f0] text-slate-500")}><Icon className="h-4 w-4" /></span>{!sidebarCollapsed && label}</span>{!sidebarCollapsed && count ? <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#39744e]">{count}</span> : null}</button>)}
          </nav>
          <div className="my-5 border-t border-slate-200" />
          {!sidebarCollapsed && <div className="flex items-center justify-between px-2"><p className="text-[9px] font-bold uppercase tracking-[.16em] text-slate-400">VOTRE ESPACE</p><button onClick={() => setSignatureOpen(true)} className="rounded p-1 text-slate-400 hover:bg-slate-100"><Settings2 className="h-3.5 w-3.5" /></button></div>}
          <button onClick={() => setSignatureOpen(true)} title="Signature" className={"mt-2 flex items-center rounded-lg py-2.5 text-left text-xs text-slate-600 hover:bg-slate-100 " + (sidebarCollapsed ? "justify-center px-1" : "gap-3 px-3")}><Signature className="h-4 w-4" />{!sidebarCollapsed && "Signature"}</button>
          
        </aside>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-2 sm:p-3">
          {notice && <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-[80] flex max-w-[min(92vw,360px)] items-start gap-2.5 rounded-xl border border-[#dce7de] bg-white px-4 py-3 text-xs text-[#244b34] shadow-xl shadow-[#173b2b]/10"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#39744e]" /><span className="flex-1 leading-5">{notice}</span><button onClick={() => setNotice("")} aria-label="Fermer la notification" className="grid h-7 w-7 place-items-center rounded-full bg-rose-50 text-rose-600 transition hover:bg-rose-100"><X className="h-3.5 w-3.5" /></button></div>}
          <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
            <div><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#9a7b36]">ESPACE DE TRAVAIL</p><h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{folder}</h1></div>
            <div className="flex items-center gap-1.5"><button onClick={() => { setMailLoading(true); void listMail({ data: { token: sessionToken, folder } }).then((r) => setMessages(r.messages.map((m) => ({ ...m, id: `${m.folder}:${m.id}`, uid: m.id, date: new Date(m.date).toLocaleString("fr-FR"), sortDate: new Date(m.date).getTime(), initials: (m.from || "?").slice(0, 2).toUpperCase(), color: "bg-[#e8efe9] text-[#315b40]" })) as MailItem[])).catch((e) => pushNotification(e instanceof Error ? e.message : "Actualisation impossible.")).finally(() => setMailLoading(false)); }} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50" title="Actualiser"><RefreshCw className="h-4 w-4" /></button><button onClick={() => setSignatureOpen(true)} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 md:hidden" title="Signature"><Signature className="h-4 w-4" /></button></div>
          </div>
          <div ref={splitPaneRef} className="grid min-h-0 flex-1 overflow-hidden rounded-xl border border-[#d8e1da] bg-white shadow-sm grid-cols-1 xl:grid-cols-[minmax(0,340px)_8px_minmax(0,1fr)]" style={{ gridTemplateColumns: typeof window !== "undefined" && window.innerWidth >= 1280 ? (messageListCollapsed ? "0px 8px minmax(0, 1fr)" : messageListWidth + "px 8px minmax(0, 1fr)") : undefined }}>
            <div className={(selected ? "hidden xl:flex " : "flex ") + "min-h-0 min-w-0 flex-col border-r border-[#dfe6e0] " + (messageListCollapsed ? "hidden xl:hidden" : "")}>
              <div className="flex items-center justify-between border-b border-[#edf0ed] px-4 py-3"><div className="flex items-center gap-2"><input type="checkbox" aria-label="Sélectionner tous les messages" className="accent-[#285b3d]" /><span className="text-[10px] font-medium text-slate-500">Sélectionner</span></div><div className="relative"><button type="button" onClick={() => setSortMenuOpen((open) => !open)} className="flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium text-slate-600 hover:bg-slate-100">{sortOrder === "newest" ? "Plus récents" : "Plus anciens"} <ChevronDown className="h-3 w-3" /></button>{sortMenuOpen && <div className="absolute right-0 top-full z-30 mt-1 w-36 rounded-lg border border-slate-200 bg-white p-1 shadow-lg"><button type="button" onClick={() => { setSortOrder("newest"); setSortMenuOpen(false); }} className={"w-full rounded-md px-3 py-2 text-left text-[11px] " + (sortOrder === "newest" ? "bg-[#edf4ee] font-semibold text-[#24543b]" : "text-slate-600 hover:bg-slate-50")}>Plus récents</button><button type="button" onClick={() => { setSortOrder("oldest"); setSortMenuOpen(false); }} className={"w-full rounded-md px-3 py-2 text-left text-[11px] " + (sortOrder === "oldest" ? "bg-[#edf4ee] font-semibold text-[#24543b]" : "text-slate-600 hover:bg-slate-50")}>Plus anciens</button></div>}</div></div>
              <div className="border-b border-[#edf0ed] px-3 py-2 md:hidden"><div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher…" className="h-9 w-full rounded-lg bg-slate-50 pl-9 pr-3 text-xs outline-none" /></div></div>
              {folder === "Boîte de réception" ? <div className="flex shrink-0 gap-1 overflow-x-auto overscroll-x-contain border-b border-[#aeb8b1] bg-[#f2f4f2] px-2 py-1.5 [scrollbar-width:thin]" onWheel={(e)=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.currentTarget.scrollLeft+=e.deltaY;}}}>
                {inboxCategories.map((category) => <button key={category} type="button" onClick={() => { setInboxCategory(category); setSelected(null); }} className={"min-w-max shrink-0 rounded-lg border border-transparent px-3 py-2 text-center text-[10px] font-semibold transition " + (inboxCategory === category ? "border-[#cbd8ce] bg-white text-[#173b2b] shadow-sm" : "text-[#46534b] hover:bg-[#e7ebe8]")}>
                  <span>{category}</span><span className="ml-1.5 rounded-full bg-black/5 px-1.5 py-0.5 text-[9px] font-normal text-[#69746d]">{inboxCategoryCounts[category]}</span>
                </button>)}
              </div> : null}
              <div className="flex-1 overflow-y-auto">
                {visibleMessages.map((mail) => <button key={mail.id} onClick={() => { setSelected(mail.id); markRead(mail.id); }} className={"group flex w-full min-h-0 items-center gap-2 border-b border-[#f0f2f0] px-2.5 py-1 text-left leading-tight transition hover:bg-[#f8faf8] " + (selected === mail.id ? "bg-[#f0f5f0] xl:bg-[#f8faf8]" : "")}>
                  <span className={"grid h-6 w-6 shrink-0 place-items-center rounded-full text-[9px] font-bold " + mail.color}>{mail.initials}</span>
                  <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className={"truncate text-[11px] leading-4 " + (mail.unread ? "font-bold text-slate-900" : "font-semibold text-slate-800")}>{mail.subject || "(Sans objet)"}</span><span className="shrink-0 text-[9px] leading-3 text-slate-400">{mail.date}</span></span><span className="mt-0 flex items-center justify-between gap-2 leading-3"><span className="truncate text-[9px] leading-3 text-slate-500">{mail.email.toLowerCase() === email.toLowerCase() ? "À : " + (mail.to || []).map((recipient) => recipient.email).join(", ") : mail.from + " · " + mail.email}</span><span className="flex shrink-0 items-center gap-1">{mail.starred && <Star className="h-3 w-3 fill-[#c5a34f] text-[#c5a34f]" />}{mail.unread && <span className="h-1.5 w-1.5 rounded-full bg-[#3d8055]" />}</span></span></span>
                </button>)}
                {!visibleMessages.length && <div className="p-8 text-center text-xs text-slate-500">{folder === "Boîte de réception" ? `Aucun message dans « ${inboxCategory} ».` : "Aucun message dans ce dossier."}</div>}
              </div>
              
            </div>

            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Redimensionner la liste des messages"
              aria-valuemin={0}
              aria-valuemax={splitPaneRef.current ? Math.max(180, splitPaneRef.current.clientWidth - 320) : 1200}
              aria-valuenow={messageListCollapsed ? 0 : messageListWidth}
              tabIndex={0}
              title={messageListCollapsed ? "Cliquer pour rouvrir la liste des messages" : "Faire glisser pour ajuster la largeur ; pousser complètement à gauche pour replier"}
              onClick={() => { if (messageListCollapsed) setMessageListCollapsed(false); }}
              onPointerDown={(event) => {
                if (window.innerWidth < 1280 || messageListCollapsed) return;
                splitDragging.current = true;
                event.currentTarget.setPointerCapture(event.pointerId);
                resizeMessageList(event.clientX);
              }}
              onPointerMove={(event) => { if (splitDragging.current) resizeMessageList(event.clientX); }}
              onPointerUp={(event) => {
                splitDragging.current = false;
                if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
              }}
              onPointerCancel={() => { splitDragging.current = false; }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setMessageListCollapsed((value) => !value);
                } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                  event.preventDefault();
                  setMessageListCollapsed(false);
                  const bounds = splitPaneRef.current?.getBoundingClientRect();
                  const maxWidth = bounds ? Math.max(180, bounds.width - 320) : 1200;
                  setMessageListWidth((width) => Math.max(180, Math.min(maxWidth, width + (event.key === "ArrowRight" ? 24 : -24))));
                }
              }}
              className="group hidden xl:flex cursor-col-resize touch-none items-center justify-center bg-[#f2f5f2] outline-none transition-colors hover:bg-[#e3ece5] focus-visible:bg-[#dce9df]"
            >
              <span className="flex h-12 w-2 items-center justify-center rounded-full bg-[#c5d1c7] text-[#315b40] transition-all group-hover:w-3 group-hover:bg-[#39744e] group-hover:text-white">
                {messageListCollapsed ? <ChevronRight className="h-3 w-3" /> : <span className="h-7 w-[2px] rounded-full bg-current" />}
              </span>
            </div>
            <div className={(selected ? "flex " : "hidden xl:flex ") + "min-h-0 min-w-0 flex-col"}>
              {activeMail ? <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf0ed] px-4 py-3 sm:px-6"><div className="flex items-center gap-1"><button onClick={() => setSelected(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" title="Retour aux messages"><ArrowLeft className="h-4 w-4" /></button><button onClick={() => toggleStar(activeMail.id)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><Star className={"h-4 w-4 " + (activeMail.starred ? "fill-[#c5a34f] text-[#c5a34f]" : "")} /></button><button onClick={() => moveTo(activeMail.id, "Archives")} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" title="Archiver"><Archive className="h-4 w-4" /></button><button onClick={() => moveTo(activeMail.id, "Corbeille")} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" title="Supprimer"><Trash2 className="h-4 w-4" /></button></div><button onClick={() => startReply(false)} title="Répondre" className="rounded-lg border border-[#cbd8ce] bg-[#edf4ee] px-2.5 py-2 text-[10px] font-semibold text-[#234b32] hover:bg-[#e1ece3]"><Reply className="inline h-3.5 w-3.5" /><span className="ml-1 hidden sm:inline">Répondre</span></button><button onClick={() => startReply(false,true)} title="Répondre à tous" className="rounded-lg border border-slate-200 px-2.5 py-2 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"><Reply className="inline h-3.5 w-3.5" /><span className="ml-1 hidden sm:inline">À tous</span></button><button onClick={() => startReply(true)} title="Transférer" className="rounded-lg border border-slate-200 px-2.5 py-2 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"><Forward className="inline h-3.5 w-3.5" /><span className="ml-1 hidden sm:inline">Transférer</span></button><button onClick={startShare} title="Partager" className="rounded-lg border border-[#cbd8ce] bg-[#edf4ee] px-2.5 py-2 text-[10px] font-semibold text-[#234b32] hover:bg-[#e1ece3]"><Share2 className="inline h-3.5 w-3.5" /><span className="ml-1 hidden sm:inline">Partager</span></button><div className="flex items-center gap-1"><button onClick={() => { const index = visibleMessages.findIndex((m) => m.id === activeMail.id); const previous = visibleMessages[index + 1]; if (previous) { setSelected(previous.id); markRead(previous.id); } }} title="Message précédent" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><ChevronLeft className="h-4 w-4" /></button><button onClick={() => { const index = visibleMessages.findIndex((m) => m.id === activeMail.id); const next = visibleMessages[index - 1]; if (next) { setSelected(next.id); markRead(next.id); } }} title="Message suivant" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><ChevronRight className="h-4 w-4" /></button><button onClick={() => { void navigator.clipboard?.writeText(activeMail.text || activeMail.preview || ""); pushNotification("Contenu du message copié."); }} title="Copier le contenu" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><MoreHorizontal className="h-4 w-4" /></button></div></div>
                <article className="flex-1 overflow-y-auto p-3 sm:p-4">
                    <div className="mx-auto max-w-4xl">
                     <div className="mb-3 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-[#edf0ed] pb-3">
                       <h2 className="min-w-0 flex-1 break-words text-base font-semibold leading-snug tracking-tight text-slate-900 sm:text-lg">{activeMail.subject || "(Sans objet)"}</h2>
                       <div className="flex min-w-0 flex-1 items-center gap-2 sm:justify-end">
                         <span className={"grid h-8 w-8 shrink-0 place-items-center rounded-full text-[10px] font-bold " + activeMail.color}>{activeMail.initials}</span>
                         <div className="min-w-0 flex-1 sm:flex-none sm:text-right">
                           <p className="break-words text-[11px] font-semibold text-slate-800">{activeMail.from}</p>
                           <p className="break-all text-[10px] text-slate-400">{activeMail.email}</p>
                           <p className="break-words text-[10px] text-slate-400">{activeMail.date}</p>
                         </div>
                       </div>
                     </div>
                     <div className="mb-1 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[#edf0ed] pb-2 text-[10px] text-slate-500">
                       <span className="min-w-0 break-all"><span className="font-semibold text-slate-600">À :</span> {activeMail.email.toLowerCase() === email.toLowerCase() ? (activeMail.to || []).map((recipient) => recipient.email).join(", ") || "Destinataire non renseigné" : email || "contact@ltgroup-ci.com"}</span>
                       {activeMail.email.toLowerCase() === email.toLowerCase() && Boolean(activeMail.cc?.length) && <span className="min-w-0 break-all"><span className="font-semibold text-slate-600">Cc :</span> {activeMail.cc?.map((recipient) => recipient.email).join(", ")}</span>}
                     </div>
                    <div className="min-h-[120px] w-full py-3 text-sm leading-7 text-slate-700">{activeMail.html ? <iframe title={"Corps du message : " + activeMail.subject} sandbox="allow-same-origin" referrerPolicy="no-referrer" srcDoc={`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: https:; style-src 'unsafe-inline'; font-src data: https:; form-action 'none'; base-uri 'none'; object-src 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box;max-width:100%!important}html,body{width:100%!important;max-width:100%!important;min-width:0!important;margin:0;padding:0;overflow-x:hidden}body{font-family:Arial,sans-serif;font-size:14px;line-height:1.55;color:#26382d;overflow-wrap:anywhere;word-break:normal;padding:8px 10px;text-align:justify;text-justify:inter-word;hyphens:auto}p{margin:0 0 10px;line-height:1.55;text-align:justify;overflow-wrap:anywhere;word-break:normal}p:last-child{margin-bottom:0}div,section,article{max-width:100%!important;min-width:0!important;line-height:1.5;overflow-wrap:anywhere}h1,h2,h3,h4{margin:14px 0 7px;line-height:1.3;text-align:left;color:#183b2a;overflow-wrap:anywhere}ul,ol{margin:8px 0;padding-left:22px;text-align:left}li{margin:3px 0;line-height:1.45;overflow-wrap:anywhere}img,svg{max-width:100%!important;height:auto!important;object-fit:contain}table{width:auto!important;max-width:100%!important;border-collapse:collapse;table-layout:auto!important;margin:0!important}tbody,tr{max-width:100%!important}tr{height:auto!important}th,td{width:auto!important;max-width:100%!important;min-width:0!important;padding:3px 5px;border:0;text-align:left;vertical-align:top;overflow-wrap:anywhere!important;word-break:break-word!important}td:empty,th:empty{display:none!important}table:has(td:empty) td:empty{display:none!important}img{max-width:160px!important}body>table{width:auto!important;max-width:100%!important}body>table>tbody>tr>td{padding:2px 4px!important}a{color:#28613f;overflow-wrap:anywhere!important;word-break:break-word!important}blockquote{max-width:100%!important;margin:10px 0;padding:8px 12px;border-left:3px solid #d9bf78;background:#f7faf7;overflow-wrap:anywhere}pre,code{white-space:pre-wrap!important;overflow-wrap:anywhere!important;word-break:break-word!important;max-width:100%!important}*[style*="width"]{max-width:100%!important}*[style*="min-width"]{min-width:0!important}</style></head><body>${normalizeLegacyEmailHtml(activeMail.html)}</body></html>`} onLoad={(event) => {
                        const frame = event.currentTarget;
                        try {
                          const doc = frame.contentDocument;
                          if (doc) {
                            const hasUsefulContent = (node: Element) => {
                              const text = (node.textContent || "").replace(/\\s+/g, " ").trim();
                              return Boolean(node.querySelector("img,svg,a[href]")) || text.length > 0;
                            };
                            const isSignature = (node: Element) => {
                              const text = (node.textContent || "").trim();
                              const hasContact = Boolean(node.querySelector('a[href^="mailto:"],a[href^="tel:"],a[href*="wa.me"],a[href*="facebook"],a[href*="linkedin"],a[href*="instagram"],a[href*="http"]')) || /[\\w.+-]+@[\\w.-]+\\.[A-Za-z]{2,}|(?:\\+?\\d[\\d ()-]{7,}\\d)/.test(text);
                              return hasContact && text.length < 2200;
                            };
                            const signatureCandidates = Array.from(doc.querySelectorAll("table,div,section")).filter(isSignature);
                            const signature = signatureCandidates
                              .filter((candidate) => !Array.from(candidate.children).some((child) => isSignature(child)))
                              .sort((a, b) => b.querySelectorAll("img,a[href]").length - a.querySelectorAll("img,a[href]").length)[0];
                            if (signature && signature !== doc.body) {
                              let root: Element = signature;
                              while (root.parentElement && root.parentElement !== doc.body && root.parentElement.querySelector("img") && isSignature(root.parentElement)) root = root.parentElement;
                              const wrapper = doc.createElement("div");
                              wrapper.setAttribute("data-lt-signature", "true");
                              wrapper.style.cssText = "display:block;width:100%;max-width:100%;min-width:0;margin:14px 0 0;padding:0;text-align:left;overflow:hidden;";
                              root.parentNode?.insertBefore(wrapper, root);
                              wrapper.appendChild(root);
                              doc.body.appendChild(wrapper);

                              wrapper.querySelectorAll("p,div,section,article,span,a,li,td,th").forEach((node) => {
                                const el = node as HTMLElement;
                                el.style.maxWidth = "100%";
                                el.style.minWidth = "0";
                                el.style.textAlign = "left";
                                el.style.overflowWrap = "anywhere";
                                el.style.wordBreak = "normal";
                              });
                              wrapper.querySelectorAll("p").forEach((node) => {
                                const el = node as HTMLElement;
                                el.style.marginTop = "0";
                                el.style.marginBottom = "4px";
                                el.style.lineHeight = "1.35";
                              });
                              wrapper.querySelectorAll("td,th").forEach((node) => {
                                const cell = node as HTMLElement;
                                if (!hasUsefulContent(cell) && !cell.querySelector("img,svg,a,table")) cell.remove();
                                else {
                                  cell.style.padding = "2px 6px";
                                  cell.style.verticalAlign = "top";
                                  cell.style.textAlign = "left";
                                  cell.style.width = "auto";
                                  cell.style.minWidth = "0";
                                }
                              });
                              wrapper.querySelectorAll("tr").forEach((node) => {
                                const row = node as HTMLElement;
                                Array.from(row.children).forEach((cell) => {
                                  const item = cell as HTMLElement;
                                  if (!(item.textContent || "").trim() && !item.querySelector("img,svg,a,table")) item.remove();
                                });
                                if (!row.querySelector("td,th") && !(row.textContent || "").trim()) row.remove();
                              });

                              const tables = Array.from(wrapper.querySelectorAll("table"));
                              const sectionTable = tables.map((table) => {
                                const firstRow = table.querySelector(":scope > tbody > tr,:scope > tr");
                                const cells = firstRow ? Array.from(firstRow.children).filter((cell) => hasUsefulContent(cell)) : [];
                                return { table, cells };
                              }).filter((item) => item.cells.length >= 2 && item.cells.length <= 4)
                                .sort((a, b) => b.cells.length - a.cells.length)[0];
                              if (sectionTable) {
                                const table = sectionTable.table as HTMLTableElement;
                                table.style.width = "100%";
                                table.style.maxWidth = "100%";
                                table.style.tableLayout = "fixed";
                                table.style.borderCollapse = "collapse";
                                const equalRow = sectionTable.cells[0]?.parentElement as HTMLElement | null;
                                if (equalRow) {
                                  equalRow.style.display = "flex";
                                  equalRow.style.flexDirection = "row";
                                  equalRow.style.flexWrap = "wrap";
                                  equalRow.style.width = "100%";
                                  equalRow.style.alignItems = "flex-start";
                                  equalRow.style.gap = "12px";
                                }
                                sectionTable.cells.forEach((cell, index) => {
                                  const item = cell as HTMLElement;
                                  item.style.flex = "1 1 auto";
                                  item.style.width = "auto";
                                  item.style.maxWidth = "100%";
                                  item.style.boxSizing = "border-box";
                                  item.style.minWidth = "min(120px,100%)";
                                  item.style.padding = "0 8px 0 0";
                                  item.style.verticalAlign = "top";
                                  item.style.textAlign = "left";
                                });
                              }
                              wrapper.querySelectorAll("table").forEach((node) => {
                                const table = node as HTMLTableElement;
                                if (table !== sectionTable?.table) {
                                  table.style.width = "auto";
                                  table.style.maxWidth = "100%";
                                  table.style.tableLayout = "auto";
                                  table.style.borderCollapse = "collapse";
                                  table.style.margin = "0";
                                }
                              });
                              wrapper.querySelectorAll("img").forEach((node) => {
                                const img = node as HTMLImageElement;
                                img.style.maxWidth = "100%";
                                img.style.height = "auto";
                                img.style.margin = "0";
                                img.style.objectFit = "contain";
                              });
                              wrapper.querySelectorAll("a").forEach((node) => {
                                const link = node as HTMLElement;
                                link.style.display = "inline-block";
                                link.style.margin = "0 0 3px";
                                link.style.textAlign = "left";
                              });
                            }
                            doc.querySelectorAll("body > table:not(:has([data-lt-signature]))").forEach((node) => {
                              const table = node as HTMLTableElement;
                              table.style.maxWidth = "100%";
                              table.style.width = "auto";
                            });
                          }
                          const height = doc?.documentElement.scrollHeight || doc?.body?.scrollHeight || 320;
                          frame.style.height = Math.max(220, Math.min(height + 12, 4000)) + "px";
                        } catch {
                          frame.style.height = "min(72vh, 900px)";
                        }
                      }} className="block min-h-[220px] w-full max-w-full rounded-lg border border-[#e4eae5] bg-white" style={{ height: "min(72vh, 900px)" }} /> : <div className="max-w-full break-words whitespace-pre-wrap text-justify text-sm leading-7 [overflow-wrap:anywhere] [hyphens:auto]">{activeMail.text || activeMail.preview || "Ce message ne contient pas de texte lisible."}</div>}{activeMail.attachments?.length > 0 && <section className="mt-7 border-t border-[#e3e9e4] pt-5">
                      <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-slate-700"><Paperclip className="h-4 w-4 text-slate-400" /> Pièces jointes <span className="font-normal text-slate-400">({activeMail.attachments.length} fichier(s))</span></div>
                      <div className="flex flex-col gap-3">
                        {activeMail.attachments.map((file, index) => {
                          const mime = (file.contentType || "application/octet-stream").toLowerCase();
                          const imageFile = mime.startsWith("image/");
                          const sizeLabel = file.size < 1024 * 1024 ? Math.max(1, Math.ceil(file.size / 1024)) + " Ko" : (file.size / (1024 * 1024)).toFixed(1) + " Mo";
                          const officeFile = /\\.(docx?|xlsx?|xlsm|pptx?)$/i.test(file.filename);
                          const openAttachment = (downloadOnly = false) => {
                            if (!file.content) return;
                            try {
                              const binary = atob(file.content);
                              const bytes = new Uint8Array(binary.length);
                              for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
                              const blob = new Blob([bytes], { type: mime });
                              const url = URL.createObjectURL(blob);
                              const link = document.createElement("a");
                              link.href = url;
                              if (downloadOnly || officeFile) link.download = file.filename;
                              else { link.target = "_blank"; link.rel = "noopener noreferrer"; }
                              document.body.appendChild(link);
                              link.click();
                              link.remove();
                              window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
                            } catch { pushNotification("Impossible de préparer ce fichier. Réessayez le téléchargement."); }
                          };
                          const href = file.content ? `data:${mime};base64,${file.content}` : "";
                          return imageFile && href ? <figure key={index} className="my-1 flex flex-col items-start gap-1">
                            <a href={href} target="_blank" rel="noreferrer" className="block max-w-full"><img src={href} alt={file.filename} loading="lazy" className="h-auto max-h-[560px] max-w-full rounded-lg border border-[#e3e9e4] object-contain" /></a>
                            <figcaption className="text-[10px] text-slate-400">{file.filename} · {sizeLabel}</figcaption>
                          </figure> : <div key={index} className="flex min-h-8 min-w-0 items-center gap-2 border-b border-[#edf0ed] py-1">
                            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-[#eef4ef] text-[#315b40]"><Paperclip className="h-3.5 w-3.5" /></span>
                            <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-slate-700" title={file.filename}>{file.filename}</p><p className="text-[10px] text-slate-400">{sizeLabel} · {mime.split("/").pop()?.toUpperCase() || "FICHIER"}</p></div>
                            {file.content ? <><button type="button" onClick={() => openAttachment(officeFile)} className="shrink-0 rounded-md border border-[#cbd8ce] px-2 py-1 text-[10px] font-semibold text-[#315b40] hover:bg-[#eef4ef]">{officeFile ? "Télécharger pour lire" : mime === "application/pdf" ? "Lire" : "Ouvrir"}</button><button type="button" onClick={() => openAttachment(true)} aria-label={"Télécharger " + file.filename} className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-slate-200 text-[#315b40] transition hover:bg-[#eef4ef]"><Download className="h-3.5 w-3.5" /></button></> : <span className="text-[10px] text-slate-400">Fichier indisponible</span>}
                          </div>;
                        })}
                      </div>
                    </section>}
                    </div>
                  </div>
                </article>
              </> : <div className="flex flex-1 flex-col items-center justify-center p-8 text-center"><div className="grid h-16 w-16 place-items-center rounded-2xl bg-[#eef3ee] text-[#427454]"><Mail className="h-7 w-7" /></div><h2 className="mt-5 text-base font-semibold">Votre espace de messagerie</h2><p className="mt-2 max-w-xs text-xs leading-6 text-slate-400">Sélectionnez un message pour le lire ou rédigez une nouvelle communication.</p><button onClick={startNewMessage} className="mt-5 flex h-10 items-center gap-2 rounded-lg bg-[#173b2b] px-4 text-xs font-semibold text-white"><PenLine className="h-4 w-4" /> Rédiger un message</button></div>}
            </div>
          </div>
          
        </section>
      </div>

      {compose && <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0b1c13]/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-5"><section className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl"><header className="flex items-center justify-between bg-[#173b2b] px-5 py-3 text-white"><div className="flex items-center gap-2"><PenLine className="h-4 w-4" /><strong className="text-xs">{composeMode === "share" ? "Partager dans la conversation" : composeMode === "forward" ? "Transférer le message" : composeMode === "reply" ? "Répondre" : "Nouveau message"}</strong></div><button onClick={() => void closeComposer()} aria-label="Fermer" className="grid h-8 w-8 place-items-center rounded-full border border-rose-300/50 bg-rose-600 text-white transition hover:bg-rose-700"><X className="h-4 w-4" /></button></header><div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2"><div className="flex flex-wrap items-center gap-2">{composeMode !== "share" && <button onClick={() => void persistComposerDraft().then(() => { pushNotification("Brouillon sauvegardé."); })} className="rounded-lg px-3 py-2 text-[11px] font-semibold text-slate-500 hover:bg-slate-100">Enregistrer le brouillon</button>}<button onClick={() => void closeComposer()} className="rounded-lg px-3 py-2 text-[11px] font-semibold text-slate-500 hover:bg-slate-100">Fermer</button><button disabled={mailLoading} onClick={() => void submitMessage()} className="flex h-9 items-center gap-2 rounded-lg bg-[#173b2b] px-4 text-[11px] font-semibold text-white hover:bg-[#24543b] disabled:opacity-60"><Send className="h-3.5 w-3.5" /> {mailLoading ? "Envoi…" : "Envoyer"}</button></div></div><div className="min-h-0 space-y-2 overflow-y-auto p-3 sm:p-4"><div className="space-y-1.5 border-b border-slate-100 pb-2"><div className="flex items-start gap-2"><span className="w-8 pt-2 text-[11px] text-slate-500">À</span><RecipientField label="À" value={composeTo} onChange={setComposeTo} contacts={mailContactsList} placeholder="Nom ou adresse e-mail" />{composeMode !== "share" && <button type="button" onClick={()=>setShowCcBcc(v=>!v)} className="shrink-0 pt-2 text-[10px] font-semibold text-[#39744e]">Cc / Cci</button>}</div>{composeMode !== "share" && showCcBcc && <><div className="flex items-start gap-2 border-t border-slate-100 pt-1"><span className="w-8 pt-2 text-[11px] text-slate-500">Cc</span><RecipientField label="Cc" value={composeCc} onChange={setComposeCc} contacts={mailContactsList} placeholder="Ajouter des personnes en copie" /></div><div className="flex items-start gap-2 border-t border-slate-100 pt-1"><span className="w-8 pt-2 text-[11px] text-slate-500">Cci</span><RecipientField label="Cci" value={composeBcc} onChange={setComposeBcc} contacts={mailContactsList} placeholder="Ajouter des destinataires masqués" /></div></>}</div>{composeMode !== "share" && <label className="flex items-center gap-3 border-b border-slate-100 pb-3"><span className="w-14 text-[11px] text-slate-400">Objet</span><input value={composeSubject} onChange={(e) => setComposeSubject(e.target.value)} placeholder="Objet du message" className="min-w-0 flex-1 text-xs leading-5 outline-none" /></label>}{composeMode !== "share" && <><div className="sticky top-0 z-10 flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1.5 shadow-sm">
{[{label:"G",cmd:"bold",style:"font-bold",title:"Gras"},{label:"I",cmd:"italic",style:"italic",title:"Italique"},{label:"U",cmd:"underline",style:"underline",title:"Souligné"},{label:"S",cmd:"strikeThrough",style:"line-through",title:"Barré"}].map((tool)=><button key={tool.cmd} type="button" title={tool.title} onMouseDown={(e)=>e.preventDefault()} onClick={()=>{editorRef.current?.focus();document.execCommand(tool.cmd);setComposeBody(editorRef.current?.innerHTML || "");}} className={"h-7 min-w-7 rounded px-2 text-xs hover:bg-slate-100 "+tool.style}>{tool.label}</button>)}
<span className="mx-1 h-5 w-px bg-slate-200"/>
<select aria-label="Style du paragraphe" title="Style du paragraphe" defaultValue="p" onMouseDown={()=>{const s=window.getSelection();if(s?.rangeCount)editorSelection.current=s.getRangeAt(0).cloneRange();}} onChange={(e)=>{editorRef.current?.focus();const s=window.getSelection();if(editorSelection.current&&s){s.removeAllRanges();s.addRange(editorSelection.current);}document.execCommand("formatBlock",false,e.target.value);setComposeBody(editorRef.current?.innerHTML||"");}} className="h-7 max-w-[118px] rounded border border-slate-200 bg-white px-1.5 text-[10px]"><option value="p">Paragraphe</option><option value="h1">Titre 1</option><option value="h2">Titre 2</option><option value="h3">Titre 3</option><option value="blockquote">Citation</option></select>
<button type="button" title="Liste à puces" onMouseDown={(e)=>e.preventDefault()} onClick={()=>{editorRef.current?.focus();document.execCommand("insertUnorderedList");setComposeBody(editorRef.current?.innerHTML || "");}} className="rounded px-2 py-1 text-[10px] hover:bg-slate-100">• Puces</button>
<button type="button" title="Liste numérotée" onMouseDown={(e)=>e.preventDefault()} onClick={()=>{editorRef.current?.focus();document.execCommand("insertOrderedList");setComposeBody(editorRef.current?.innerHTML || "");}} className="rounded px-2 py-1 text-[10px] hover:bg-slate-100">1. Numéros</button>
<span className="mx-1 h-5 w-px bg-slate-200"/>
{[{label:"←",cmd:"outdent",title:"Diminuer le retrait"},{label:"→",cmd:"indent",title:"Augmenter le retrait"},{label:"≡",cmd:"justifyLeft",title:"Aligner à gauche"},{label:"☰",cmd:"justifyCenter",title:"Centrer"},{label:"≣",cmd:"justifyRight",title:"Aligner à droite"}].map(tool=><button key={tool.cmd} type="button" title={tool.title} onMouseDown={(e)=>e.preventDefault()} onClick={()=>{editorRef.current?.focus();document.execCommand(tool.cmd);setComposeBody(editorRef.current?.innerHTML||"");}} className="h-7 min-w-7 rounded px-2 text-xs hover:bg-slate-100">{tool.label}</button>)}
<label title="Couleur du texte" className="flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[10px] hover:bg-slate-100">A<input type="color" className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0" onMouseDown={()=>{const selection=window.getSelection();if(selection?.rangeCount) editorSelection.current=selection.getRangeAt(0).cloneRange();}} onChange={(e)=>{const editor=editorRef.current;if(!editor)return;editor.focus();const selection=window.getSelection();if(editorSelection.current&&selection){selection.removeAllRanges();selection.addRange(editorSelection.current);}document.execCommand("styleWithCSS",false,"true");document.execCommand("foreColor",false,e.target.value);setComposeBody(editor.innerHTML);}}/></label>
<label title="Couleur de fond" className="flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[10px] hover:bg-slate-100">Fond<input type="color" defaultValue="#fff2b3" className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0" onMouseDown={()=>{const selection=window.getSelection();if(selection?.rangeCount) editorSelection.current=selection.getRangeAt(0).cloneRange();}} onChange={(e)=>{const editor=editorRef.current;if(!editor)return;editor.focus();const selection=window.getSelection();if(editorSelection.current&&selection){selection.removeAllRanges();selection.addRange(editorSelection.current);}document.execCommand("styleWithCSS",false,"true");document.execCommand("hiliteColor",false,e.target.value);setComposeBody(editor.innerHTML);}}/></label>
<button type="button" title="Effacer le formatage" onMouseDown={(e)=>e.preventDefault()} onClick={()=>{editorRef.current?.focus();document.execCommand("removeFormat");setComposeBody(editorRef.current?.innerHTML || "");}} className="rounded px-2 py-1 text-[10px] hover:bg-slate-100">Effacer</button>
</div></>}{composeMode !== "share" && <><div ref={editorRef} contentEditable suppressContentEditableWarning onInput={(e)=>setComposeBody(e.currentTarget.innerHTML)} onPaste={(e)=>{const editor=e.currentTarget;const clipboard=e.clipboardData;const html=clipboard.getData("text/html");const plain=clipboard.getData("text/plain");if(html){window.setTimeout(()=>setComposeBody(editor.innerHTML),0);return;}if(!plain)return;e.preventDefault();editor.focus();const formatted=detectPlainTextFormatting(plain);document.execCommand("insertHTML",false,formatted);setComposeBody(editor.innerHTML);}} onKeyDown={(e)=>{if(e.key!==" "||!editorRef.current)return;const selection=window.getSelection();if(!selection?.rangeCount)return;const node=selection.anchorNode;if(!node||node.nodeType!==Node.TEXT_NODE)return;const text=node.textContent||"";const before=text.slice(0,selection.anchorOffset);const match=before.match(/(?:^|\\n)([-*]|\\d+[.)])$/);if(!match)return;e.preventDefault();const marker=match[1]||"";const range=selection.getRangeAt(0);range.setStart(node,selection.anchorOffset-marker.length);range.setEnd(node,selection.anchorOffset);range.deleteContents();document.execCommand(marker==="-"||marker==="*"?"insertUnorderedList":"insertOrderedList");setComposeBody(editorRef.current.innerHTML);}} onBlur={(e)=>setComposeBody(e.currentTarget.innerHTML)} data-placeholder="Écrivez votre message ici… (ex. - pour une puce, 1. pour une liste numérotée)" role="textbox" aria-label="Corps du message" aria-multiline="true" spellCheck style={{ color: "#172c23", caretColor: "#172c23", backgroundColor: "#fafbfa", colorScheme: "light" }} className="min-h-[320px] w-full rounded-lg border border-slate-200 bg-[#fafbfa] p-3 text-[13px] leading-[1.45] text-[#172c23] outline-none focus:border-[#6f9a79] focus:ring-2 focus:ring-[#9eb8a4]/30 [&_p]:my-1 [&_div]:my-1 [&_ul]:ml-5 [&_ul]:list-disc [&_ol]:ml-5 [&_ol]:list-decimal" /><div className="flex items-center gap-2 text-[10px] text-slate-500"><Paperclip className="h-3.5 w-3.5" /><label className="cursor-pointer font-semibold text-[#39744e]">Joindre des fichiers<input type="file" multiple className="hidden" onChange={(e) => setAttachments((old) => [...old, ...Array.from(e.target.files || [])].slice(0, 10))} /></label><span>{attachments.map((f) => f.name).join(" · ")}</span>{attachments.length > 0 && <button onClick={() => setAttachments([])} className="ml-auto text-rose-500">Retirer</button>}</div><div className="rounded-xl border border-dashed border-[#d9e3da] bg-[#f7faf7] p-3"><div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 text-[10px] font-semibold text-[#315b40]"><Signature className="h-4 w-4" /> Signature</span><button onClick={() => { closeComposer(); setSignatureOpen(true); }} className="text-[10px] font-semibold text-[#39744e] underline">Modifier</button></div><p className="mt-2 whitespace-pre-line text-[10px] leading-5 text-slate-500">{signatureText || ""}</p></div></>}</div></section></div>}

      {notificationSettingsOpen && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0b1c13]/40 p-3 backdrop-blur-[2px]"><section className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"><header className="flex items-center justify-between bg-[#173b2b] px-4 py-3 text-white"><div className="flex items-center gap-2"><Bell className="h-4 w-4" /><h2 className="text-xs font-semibold">Notifications LT Mail</h2></div><button onClick={() => setNotificationSettingsOpen(false)} className="rounded-lg p-1.5 text-white/70 hover:bg-white/10"><X className="h-4 w-4" /></button></header><div className="space-y-3 p-4"><div className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-[#edf4ee] text-[#39744e]">{soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}</div><div><p className="text-xs font-semibold text-slate-800">Signal sonore</p><p className="mt-0.5 text-[10px] text-slate-400">Son discret lors des alertes</p></div></div><button role="switch" aria-checked={soundEnabled} onClick={() => setSoundEnabled(!soundEnabled)} className={"h-6 w-11 rounded-full p-0.5 transition " + (soundEnabled ? "bg-[#39744e]" : "bg-slate-300")}><span className={"block h-5 w-5 rounded-full bg-white shadow transition " + (soundEnabled ? "translate-x-5" : "translate-x-0")} /></button></div><div className="rounded-xl border border-slate-100 p-3"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-[#edf4ee] text-[#39744e]"><Monitor className="h-4 w-4" /></div><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-slate-800">Notifications du navigateur</p><p className="mt-0.5 text-[10px] text-slate-400">Alertes même lorsque l’onglet est en arrière-plan</p></div></div><div className="mt-3 flex items-center justify-between gap-2"><span className="text-[10px] text-slate-500">Autorisation : {notificationPermission === "granted" ? "accordée" : notificationPermission === "denied" ? "refusée" : notificationPermission === "unsupported" ? "non prise en charge" : "à demander"}</span><button onClick={enableDesktopNotifications} className="rounded-lg bg-[#173b2b] px-3 py-2 text-[10px] font-semibold text-white hover:bg-[#24543b]">{notificationPermission === "granted" ? (desktopNotifications ? "Activées" : "Activer") : "Autoriser"}</button></div></div><p className="text-[10px] leading-5 text-slate-400">Les préférences sont enregistrées sur cet appareil. Les alertes de nouveaux e-mails seront actives dès que la synchronisation de la boîte sera connectée.</p><div className="flex justify-end gap-2"><button onClick={() => { playNotificationSound(); pushNotification("Test sonore lancé."); }} className="rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-semibold text-slate-600 hover:bg-slate-50">Tester le son</button><button onClick={() => setNotificationSettingsOpen(false)} className="rounded-lg bg-[#173b2b] px-3 py-2 text-[10px] font-semibold text-white">Terminer</button></div></div></section></div>}

<style>{`.ltmail{background:#e9eee9!important;color:#172c23}.ltmail [contenteditable="true"]{color:#172c23!important;-webkit-text-fill-color:#172c23;caret-color:#172c23;background-color:#fafbfa!important;color-scheme:light}.ltmail input:not([type=checkbox]):not([type=file]),.ltmail textarea,.ltmail select{border:1px solid #b9c8bd!important;background-color:#fbfcfa!important;color:#172c23!important;box-shadow:0 1px 2px rgba(16,43,32,.06)}.ltmail input::placeholder,.ltmail textarea::placeholder{color:#78877e!important}.ltmail input:focus,.ltmail textarea:focus,.ltmail select:focus{border-color:#39744e!important;outline:0;box-shadow:0 0 0 3px rgba(57,116,78,.16)!important}.ltmail [class*=bg-white]{background-color:#f8faf7!important}.ltmail [class*=border-slate-100],.ltmail [class*=border-\\[\\#edf0ed\\]]{border-color:#d5dfd7!important}.ltmail [class*=bg-\\[\\#f3f6f3\\]],.ltmail [class*=bg-\\[\\#fafbfa\\]]{background-color:#eaf0eb!important}.ltmail [class*=text-slate-400]{color:#68796e!important}.ltmail [class*=text-slate-500]{color:#52665a!important}.ltmail [class*=text-slate-600]{color:#344b3c!important}.ltmail [class*=hover\\:bg-slate-50]:hover{background-color:#e6eee7!important}.ltmail button:focus-visible{outline:2px solid #bd9b43;outline-offset:2px}.ltmail .bg-\\[\\#173b2b\\]{background-color:#123526!important}`}</style>      {profileOpen && <div className="fixed inset-0 z-[75] flex items-center justify-center bg-[#0b1c13]/45 p-3 backdrop-blur-sm"><section className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#cbd5cf] bg-white shadow-2xl"><header className="flex items-center justify-between bg-[#173b2b] px-5 py-3 text-white"><div><h2 className="text-sm font-semibold">Mon profil professionnel</h2><p className="mt-0.5 text-[10px] text-white/65">Informations affichées dans votre espace LT Mail</p></div><button onClick={()=>setProfileOpen(false)} aria-label="Fermer" className="grid h-8 w-8 place-items-center rounded-full border border-rose-300/50 bg-rose-600 text-white transition hover:bg-rose-700"><X className="h-4 w-4"/></button></header><div className="grid grid-cols-2 gap-3 p-5"><label className="text-xs font-semibold">Prénom<input value={profile.firstName} onChange={e=>updateProfile("firstName",e.target.value)} className="mt-1.5 h-10 w-full rounded-lg px-3 text-sm"/></label><label className="text-xs font-semibold">Nom<input value={profile.lastName} onChange={e=>updateProfile("lastName",e.target.value)} className="mt-1.5 h-10 w-full rounded-lg px-3 text-sm"/></label><label className="col-span-2 text-xs font-semibold">Fonction<input value={profile.role} onChange={e=>updateProfile("role",e.target.value)} className="mt-1.5 h-10 w-full rounded-lg px-3 text-sm"/></label><label className="text-xs font-semibold">Téléphone<input value={profile.phone} onChange={e=>updateProfile("phone",e.target.value)} className="mt-1.5 h-10 w-full rounded-lg px-3 text-sm"/></label><label className="text-xs font-semibold">Adresse e-mail<input value={profile.email || email} disabled className="mt-1.5 h-10 w-full rounded-lg px-3 text-sm opacity-70"/></label></div><footer className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3"><p className="text-[10px] text-slate-500">Profil actuellement conservé sur cet appareil.</p><button onClick={()=>{try{localStorage.setItem("ltmail-profile:"+email,JSON.stringify(profile));}catch { /* Browser storage or session data may be unavailable. */ } setProfileOpen(false);pushNotification("Profil enregistré sur cet appareil.");}} className="rounded-lg bg-[#173b2b] px-4 py-2.5 text-xs font-semibold text-white">Enregistrer</button></footer></section></div>}
      {signatureOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1c13]/45 p-2 backdrop-blur-[2px] sm:p-3"><section className="flex max-h-[calc(100dvh-1rem)] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"><header className="flex shrink-0 items-center justify-between bg-[#173b2b] px-3 py-2 text-white"><h2 className="text-xs font-semibold">Signature</h2><button onClick={() => setSignatureOpen(false)} className="rounded-lg bg-red-600 p-1.5 text-white transition hover:bg-red-700"><X className="h-4 w-4" /></button></header><div className="min-h-0 space-y-2 p-3"><div className="flex items-center gap-2"><div className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg border border-slate-200 bg-[#f4f7f4]">{profile.photo ? <img src={profile.photo} alt="Portrait" className="h-full w-full object-cover" /> : <UserRound className="h-4 w-4 text-slate-300" />}</div><button onClick={() => photoInput.current?.click()} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"><ImagePlus className="mr-1 inline h-3 w-3" /> Ajouter une photo</button><input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) { const reader = new FileReader(); reader.onload = () => updateProfile("photo", String(reader.result || "")); reader.readAsDataURL(file); } }} /></div><div className="grid grid-cols-2 gap-x-2 gap-y-1.5"><label><span className="mb-0.5 block text-[9px] font-semibold text-slate-600">Prénom</span><input value={profile.firstName} onChange={(e) => updateProfile("firstName", e.target.value)} className="h-8 w-full rounded-md border border-slate-200 px-2.5 text-[11px] outline-none focus:border-[#6f9a79]" /></label><label><span className="mb-0.5 block text-[9px] font-semibold text-slate-600">Nom</span><input value={profile.lastName} onChange={(e) => updateProfile("lastName", e.target.value)} className="h-8 w-full rounded-md border border-slate-200 px-2.5 text-[11px] outline-none focus:border-[#6f9a79]" /></label><label className="col-span-2"><span className="mb-0.5 block text-[9px] font-semibold text-slate-600">Fonction</span><input value={profile.role} onChange={(e) => updateProfile("role", e.target.value)} className="h-8 w-full rounded-md border border-slate-200 px-2.5 text-[11px] outline-none focus:border-[#6f9a79]" /></label><label><span className="mb-0.5 block text-[9px] font-semibold text-slate-600">Téléphone</span><input value={profile.phone} onChange={(e) => updateProfile("phone", e.target.value)} className="h-8 w-full rounded-md border border-slate-200 px-2.5 text-[11px] outline-none focus:border-[#6f9a79]" /></label><label><span className="mb-0.5 block text-[9px] font-semibold text-slate-600">E-mail</span><input type="email" value={profile.email || email} onChange={(e) => updateProfile("email", e.target.value)} className="h-8 w-full rounded-md border border-slate-200 px-2.5 text-[11px] outline-none focus:border-[#6f9a79]" /></label></div><div className="flex gap-2"><button onClick={generateSignature} className="flex-1 rounded-md bg-[#eaf1eb] px-2 py-2 text-[10px] font-semibold text-[#285b3d]">Générer</button><button onClick={saveSignature} className="flex-1 rounded-md bg-[#173b2b] px-2 py-2 text-[10px] font-semibold text-white">Enregistrer</button></div><div className="rounded-xl border border-[#dce6dd] bg-white p-3 shadow-sm"><div className="mb-2 flex items-center justify-between"><span className="text-[9px] font-bold uppercase tracking-[.12em] text-slate-400">Aperçu en direct</span><span className="rounded-full bg-[#edf4ee] px-2 py-0.5 text-[9px] font-semibold text-[#39744e]">Rendu du message</span></div><div className="flex items-start gap-3"><div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[#e3eae4] bg-[#eef3ef]">{profile.photo ? <img src={profile.photo} alt="Photo de profil" className="h-full w-full object-cover" /> : <UserRound className="m-3 h-6 w-6 text-slate-400" />}</div><div className="min-w-0 flex-1"><p className="text-sm font-bold text-[#243b2c]">{[profile.firstName,profile.lastName].filter(Boolean).join(" ") || "Votre nom"}</p>{profile.role && <p className="mt-0.5 text-[11px] font-semibold text-[#56745e]">{profile.role}</p>}{profile.phone && <p className="mt-1 text-[11px] text-slate-600">{profile.phone}</p>}<p className="text-[11px] text-slate-600">{profile.email || email}</p><div className="mt-2 flex items-center justify-between gap-3"><p className="text-[10px] font-semibold tracking-wide text-[#315b40]">LIGHT TERRA GROUP SARL</p><img src="/favicon.png" alt="Logo LIGHT TERRA GROUP SARL" className="h-10 max-w-[112px] object-contain" /></div></div></div></div><p className="text-[9px] leading-4 text-slate-400">Votre signature est mise en forme automatiquement. Aucun code HTML à saisir.</p>{signatureSaved && <p className="text-[9px] text-[#39744e]">Signature enregistrée.</p>}</div><footer className="flex shrink-0 items-center justify-between border-t border-slate-100 bg-slate-50 px-3 py-1.5"><button onClick={() => { navigator.clipboard?.writeText(signatureText); }} className="rounded-lg px-2 py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-200"><Copy className="mr-1 inline h-3 w-3" /> Copier</button><button onClick={() => setSignatureOpen(false)} className="rounded-lg bg-red-600 px-3 py-1.5 text-[10px] font-semibold text-white transition hover:bg-red-700">Fermer</button></footer></section></div>}
    </main></CommShell>
  );
}
