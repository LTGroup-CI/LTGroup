/* Production build verified: keep admin route UTF-8 safe. */
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CalendarDays, Mail, Menu, X, Video } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { LOGO_URL, FAVICON_URL, OG_IMAGE_URL, SITE_URL } from "@/lib/media";
import { activitiesQuery, companyQuery, formatDateFr } from "@/lib/site-data";
import { replyToMessage } from "@/lib/admin.functions";
import { notifyNewsSubscribers } from "@/lib/newsletter.functions";
import { optimizeNewsForPublication } from "@/lib/news.functions";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Tableau de bord — LT GROUP" },
      { name: "description", content: "Administration du site LT GROUP." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Tableau de bord — LT GROUP" },
      { property: "og:description", content: "Administration du site LT GROUP." },
      { property: "og:type", content: "website" },
      { property: "og:image", content: OG_IMAGE_URL.startsWith("http") ? OG_IMAGE_URL : `${SITE_URL}${OG_IMAGE_URL}` },
      { property: "og:image:alt", content: "Logo officiel LIGHT TERRA GROUP — Bâtir la terre, éclairer l’avenir" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: OG_IMAGE_URL.startsWith("http") ? OG_IMAGE_URL : `${SITE_URL}${OG_IMAGE_URL}` },
      { name: "twitter:image:alt", content: "Logo officiel LIGHT TERRA GROUP — Bâtir la terre, éclairer l’avenir" },
    ],
    links: [
      { rel: "icon", href: FAVICON_URL, type: "image/png" },
      { rel: "shortcut icon", href: FAVICON_URL, type: "image/png" },
      { rel: "apple-touch-icon", href: FAVICON_URL },
    ],
  }),
  component: AdminPage,
});

type Row = Record<string, unknown>;

type FieldKind = "text" | "textarea" | "number" | "boolean" | "select" | "file";
type FieldDef = {
  name: string;
  label: string;
  kind: FieldKind;
  options?: string[];
  required?: boolean;
  accept?: string;
  multiple?: boolean;
};

type TableDef = {
  key: string;
  label: string;
  table: "hero_slides" | "activities" | "news" | "projects" | "testimonials" | "partners" | "media_items" | "intro_videos" | "company_info" | "ai_knowledge" | "ai_visitors" | "ai_conversations" | "ai_conversation_messages" | "newsletter_subscribers" | "newsletter_deliveries" | "faq_items";
  order: { column: string; ascending: boolean };
  columns: string[];
  fields: FieldDef[];
  create: boolean;
};

const AI_ADMIN_DEFS: TableDef[] = [
  {
    key: "ai_visitors", label: "Assistant — visiteurs", table: "ai_visitors",
    order: { column: "last_seen_at", ascending: false },
    columns: ["full_name", "email", "phone", "company", "city", "project_type", "request_type", "budget_range", "desired_date", "consent_contact", "status", "first_seen_at", "last_seen_at"], create: false,
    fields: [],
  },
  {
    key: "ai_conversations", label: "Assistant — conversations", table: "ai_conversations",
    order: { column: "last_message_at", ascending: false },
    columns: ["visitor_id", "session_key", "intent", "status", "started_at", "last_message_at", "summary"], create: false,
    fields: [],
  },
  {
    key: "ai_conversation_messages", label: "Assistant — messages", table: "ai_conversation_messages",
    order: { column: "created_at", ascending: false },
    columns: ["conversation_id", "role", "content", "created_at"], create: false,
    fields: [],
  },
  {
    key: "newsletter_subscribers", label: "Newsletter — abonnés", table: "newsletter_subscribers",
    order: { column: "created_at", ascending: false },
    columns: ["full_name", "email", "phone", "status", "welcome_sent_at", "created_at"], create: false,
    fields: [],
  },
  {
    key: "newsletter_deliveries", label: "Newsletter — envois", table: "newsletter_deliveries",
    order: { column: "created_at", ascending: false },
    columns: ["subscriber_id", "news_id", "status", "sent_at", "error_message"], create: false,
    fields: [],
  },
];

const TABLES: TableDef[] = [
  {
    key: "hero_slides", label: "Accueil — visuels", table: "hero_slides",
    order: { column: "position", ascending: true },
    columns: ["title", "image_url", "position", "is_active"], create: true,
    fields: [
      { name: "title", label: "Titre", kind: "text" },
      { name: "subtitle", label: "Sous-titre", kind: "textarea" },
      { name: "image_url", label: "Arrière-plan du Hero (photo ou vidéo)", kind: "file", required: true, accept: "image/*,video/*" },
      { name: "cta_label", label: "Bouton", kind: "text" },
      { name: "cta_url", label: "Lien du bouton", kind: "text" },
      { name: "duration_ms", label: "Durée (ms)", kind: "number" },
      { name: "position", label: "Ordre", kind: "number" },
      { name: "is_active", label: "Actif", kind: "boolean" },
    ],
  },
  {
    key: "activities", label: "Pôles d'activité", table: "activities",
    order: { column: "position", ascending: true },
    columns: ["title", "slug", "position", "is_active"], create: true,
    fields: [
      { name: "title", label: "Titre", kind: "text", required: true },
      { name: "slug", label: "Identifiant", kind: "text", required: true },
      { name: "short_description", label: "Résumé", kind: "textarea", required: true },
      { name: "description", label: "Description", kind: "textarea" },
      { name: "icon", label: "Icône", kind: "text" },
      { name: "media_urls", label: "Photo / vidéo principal (jusqu’à 5 fichiers)", kind: "file", accept: "image/*,video/*", multiple: true },
      { name: "cover_image_url", label: "Photo de couverture", kind: "file", accept: "image/*", required: true },
      { name: "position", label: "Ordre", kind: "number" },
      { name: "is_active", label: "Actif", kind: "boolean" },
    ],
  },

  {
    key: "company_info", label: "Paramètres — identité & logo", table: "company_info",
    order: { column: "updated_at", ascending: false },
    columns: ["name", "email", "phone_primary", "city"], create: false,
    fields: [
      { name: "name", label: "Nom", kind: "text", required: true },
      { name: "slogan", label: "Slogan", kind: "text", required: true },
      { name: "description", label: "Description", kind: "textarea" },
      { name: "phone_primary", label: "Téléphone principal", kind: "text" },
      { name: "phone_secondary", label: "Téléphone secondaire", kind: "text" },
      { name: "whatsapp", label: "WhatsApp", kind: "text" },
      { name: "email", label: "E-mail", kind: "text" },
      { name: "address", label: "Adresse", kind: "text" },
      { name: "postal_box", label: "Boîte postale", kind: "text" },
      { name: "city", label: "Ville", kind: "text" },
      { name: "country", label: "Pays", kind: "text" },
      { name: "latitude", label: "Latitude GPS du siège (carte)", kind: "number" },
      { name: "longitude", label: "Longitude GPS du siège (carte)", kind: "number" },
      { name: "opening_hours", label: "Horaires", kind: "text" },
      { name: "website", label: "Site web", kind: "text" },
      { name: "facebook_url", label: "Facebook", kind: "text" },
      { name: "linkedin_url", label: "LinkedIn", kind: "text" },
      { name: "instagram_url", label: "Instagram", kind: "text" },
    ],
  },
  {
    key: "faq_items", label: "FAQ — questions fréquentes", table: "faq_items",
    order: { column: "position", ascending: true },
    columns: ["question", "category", "position", "is_active"], create: true,
    fields: [
      { name: "question", label: "Question", kind: "text", required: true },
      { name: "answer", label: "Réponse", kind: "textarea", required: true },
      { name: "category", label: "Catégorie", kind: "text", required: true },
      { name: "position", label: "Ordre", kind: "number" },
      { name: "is_active", label: "Visible sur le site", kind: "boolean" },
    ],
  },
  {
    key: "ai_knowledge", label: "Raï — base de connaissances", table: "ai_knowledge",
    order: { column: "position", ascending: true },
    columns: ["question", "answer", "is_active"], create: true,
    fields: [
      { name: "question", label: "Question", kind: "text", required: true },
      { name: "answer", label: "Réponse", kind: "textarea", required: true },
      { name: "position", label: "Ordre", kind: "number" },
      { name: "is_active", label: "Actif", kind: "boolean" },
    ],
  },
  {
    key: "intro_videos", label: "Vidéos accueil", table: "intro_videos",
    order: { column: "position", ascending: true },
    columns: ["label", "placement", "title", "position", "is_active"], create: true,
    fields: [
      { name: "label", label: "Nom interne", kind: "text", required: true },
      { name: "title", label: "Titre affiché", kind: "text" },
      { name: "description", label: "Description", kind: "textarea" },
      { name: "placement", label: "Emplacement", kind: "select", options: ["hero_intro", "home_showcase"] },
      { name: "video_url", label: "Média (photo ou vidéo)", kind: "file", required: true, accept: "image/*,video/*" },
      { name: "cta_label", label: "Bouton", kind: "text" },
      { name: "cta_url", label: "Lien", kind: "text" },
      { name: "position", label: "Ordre dans la section", kind: "number" },
      { name: "is_active", label: "Active", kind: "boolean" },
    ],
  },

  {
    key: "news", label: "Actualités", table: "news",
    order: { column: "created_at", ascending: false },
    columns: ["title", "cover_image_url", "author", "published_at", "is_published"], create: true,
    fields: [
      { name: "title", label: "Titre", kind: "text", required: true },
      { name: "slug", label: "Identifiant", kind: "text", required: true },
      { name: "excerpt", label: "Résumé", kind: "textarea" },
      { name: "content", label: "Contenu", kind: "textarea" },
      { name: "media_urls", label: "Photo / vidéo principal (jusqu’à 5 fichiers)", kind: "file", accept: "image/*,video/*", multiple: true },
      { name: "cover_image_url", label: "Photo de couverture", kind: "file", accept: "image/*", required: true },
      { name: "author", label: "Auteur", kind: "text" },
      { name: "published_at", label: "Date de publication", kind: "text" },
      { name: "is_published", label: "Publiée", kind: "boolean" },
    ],
  },
  {
    key: "projects", label: "Projets", table: "projects",
    order: { column: "position", ascending: true },
    columns: ["title", "cover_image_url", "category", "status", "is_published"], create: true,
    fields: [
      { name: "title", label: "Titre", kind: "text", required: true },
      { name: "slug", label: "Identifiant", kind: "text", required: true },
      { name: "summary", label: "Résumé", kind: "textarea" },
      { name: "content", label: "Description", kind: "textarea" },
      { name: "media_urls", label: "Photo / vidéo principal (jusqu’à 5 fichiers)", kind: "file", accept: "image/*,video/*", multiple: true },
      { name: "cover_image_url", label: "Photo de couverture", kind: "file", accept: "image/*", required: true },
      { name: "category", label: "Pôle d'activité", kind: "select" },
      { name: "location", label: "Localisation", kind: "text" },
      { name: "status", label: "État", kind: "select", options: ["en_cours", "termine", "a_venir"] },
      { name: "position", label: "Ordre", kind: "number" },
      { name: "is_featured", label: "Mise en avant", kind: "boolean" },
      { name: "is_published", label: "Publié", kind: "boolean" },
    ],
  },
  {
    key: "testimonials", label: "Témoignages", table: "testimonials",
    order: { column: "created_at", ascending: false },
    columns: ["author_name", "company", "status", "is_published"], create: false,
    fields: [
      { name: "status", label: "Modération", kind: "select", options: ["en_attente", "valide", "refuse"] },
      { name: "is_published", label: "Publier", kind: "boolean" },
    ],
  },
  {
    key: "partners", label: "Partenaires", table: "partners",
    order: { column: "position", ascending: true },
    columns: ["name", "is_active"], create: true,
    fields: [
      { name: "name", label: "Nom", kind: "text", required: true },
      { name: "logo_url", label: "Logo / média (photo ou vidéo)", kind: "file", accept: "image/*,video/*" },
      { name: "website_url", label: "Site web", kind: "text" },
      { name: "position", label: "Ordre", kind: "number" },
      { name: "is_active", label: "Actif", kind: "boolean" },
    ],
  },
  {
    key: "media", label: "Médiathèque — photos & vidéos", table: "media_items",
    order: { column: "position", ascending: true },
    columns: ["title", "kind", "is_active"], create: true,
    fields: [
      { name: "kind", label: "Type", kind: "select", options: ["photo", "video"], required: true },
      { name: "title", label: "Titre", kind: "text" },
      { name: "description", label: "Description", kind: "textarea" },
      { name: "url", label: "Fichier (photo ou vidéo)", kind: "file", required: true, accept: "image/*,video/*" },
      { name: "poster_url", label: "Image de couverture (vidéo)", kind: "file", accept: "image/*" },
      { name: "position", label: "Ordre", kind: "number" },
      { name: "is_active", label: "Actif", kind: "boolean" },
    ],
  },
];

const field =
  "mt-1 block h-9 min-w-0 w-full max-w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-[13px] leading-5 outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20";

function slugify(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function todayIsoDate() { return new Date().toISOString().slice(0, 10); }

function safeFileName(name: string) {
  const ext = name.includes(".") ? "." + name.split(".").pop()!.toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  const base = name.replace(/\.[^/.]+$/, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
  return (base || "fichier") + "-" + crypto.randomUUID() + ext;
}

async function canvasToFile(bitmap: ImageBitmap, width: number, height: number, type: "image/png" | "image/jpeg", background: string | null, fit = 0.82) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Impossible de préparer une déclinaison du logo.");
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  const scale = Math.min((width * fit) / bitmap.width, (height * fit) / bitmap.height);
  const drawWidth = Math.max(1, Math.round(bitmap.width * scale));
  const drawHeight = Math.max(1, Math.round(bitmap.height * scale));
  const x = Math.round((width - drawWidth) / 2);
  const y = Math.round((height - drawHeight) / 2);
  ctx.drawImage(bitmap, x, y, drawWidth, drawHeight);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.92));
  if (!blob) throw new Error("Impossible de générer une déclinaison du logo.");
  return new File([blob], type === "image/png" ? "logo.png" : "logo.jpg", { type });
}

async function generateBrandAssets(file: File) {
  if (file.size > 10 * 1024 * 1024) throw new Error("Logo trop volumineux (10 Mo maximum).");
  if (file.type !== "image/png") throw new Error("Le logo maître doit être un PNG avec transparence.");

  const bitmap = await createImageBitmap(file);
  try {
    const jpg = await canvasToFile(bitmap, Math.max(bitmap.width, 1200), Math.max(bitmap.height, 800), "image/jpeg", "#ffffff", 0.92);
    const favicon = await canvasToFile(bitmap, 512, 512, "image/png", null, 0.82);
    const og = await canvasToFile(bitmap, 1200, 630, "image/png", "#ffffff", 0.68);

    const uploads = [
      ["brand/logo.png", file, "image/png"],
      ["brand/logo.jpg", jpg, "image/jpeg"],
      ["brand/favicon.png", favicon, "image/png"],
      ["brand/og.png", og, "image/png"],
    ] as const;

    const version = String(Date.now());
    const urls: Record<string, string> = {};
    for (const [path, body, contentType] of uploads) {
      const { error } = await supabase.storage.from("site-media").upload(path, body, {
        cacheControl: "3600",
        upsert: true,
        contentType,
      });
      if (error) throw new Error(error.message);
      urls[path] = supabase.storage.from("site-media").getPublicUrl(path).data.publicUrl + "?v=" + version;
    }
    return urls;
  } finally {
    bitmap.close();
  }
}

// Compresse automatiquement les photos (max 1920 px, WebP qualité 82) avant envoi.
async function compressImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) return file;
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
  } finally {
    bitmap.close();
  }
}

async function uploadSiteFile(original: File, folder: string) {
  const allowed = /^(image\/(jpeg|png|webp|gif|svg\+xml)|video\/(mp4|webm|quicktime))$/i;
  if (!allowed.test(original.type)) throw new Error("Format non pris en charge. Utilisez une image ou une vidéo web.");
  const file = await compressImage(original);
  if (file.type.startsWith("video/") && file.size > 15 * 1024 * 1024) {
    throw new Error("Vidéo trop lourde (15 Mo maximum). Réduisez-la avant l'envoi (ex. 720p, 30 secondes).");
  }
  if (file.size > 15 * 1024 * 1024) throw new Error("Fichier trop volumineux (15 Mo maximum).");
  const path = folder + "/" + safeFileName(file.name);
  const { error } = await supabase.storage.from("site-media").upload(path, file, { cacheControl: "31536000", upsert: false, contentType: file.type });
  if (error) throw new Error(error.message);
  return supabase.storage.from("site-media").getPublicUrl(path).data.publicUrl;
}

function newRowFor(def: TableDef, rows: Row[]) {
  const row: Row = {};
  const first = rows.length ? Math.min(...rows.map((r) => Number(r["position"] ?? 0))) - 1 : 0;
  if (def.table === "news") Object.assign(row, { author: "LT Group", published_at: todayIsoDate(), is_published: false, media_urls: [] });
  if (def.table === "projects") Object.assign(row, { position: first, status: "en_cours", is_published: false, is_featured: false, media_urls: [] });
  if (def.table === "partners") Object.assign(row, { position: first, is_active: true });
  if (def.table === "media_items") Object.assign(row, { kind: "photo", position: first, is_active: true });
  if (def.table === "intro_videos") Object.assign(row, { position: first, placement: "home_showcase", is_active: true });
  if (def.table === "hero_slides") Object.assign(row, { position: first, duration_ms: 6000, is_active: true });
  if (def.table === "activities") Object.assign(row, { position: first, is_active: true, media_urls: [] });
  if (def.table === "ai_knowledge") Object.assign(row, { position: first, is_active: true });
  if (def.table === "company_info") Object.assign(row, { name: "LT GROUP", slogan: "Bâtir la terre, éclairer l’avenir" });
  return row;
}

function AdminPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [tab, setTab] = useState("dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: company } = useQuery(companyQuery);
  const queryClient = useQueryClient();

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data } = await supabase.auth.getUser();
      if (!active) return;
      if (!data.user) {
        void navigate({ to: "/me" });
        return;
      }
      const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id).eq("role", "admin").maybeSingle();
      if (!role) {
        toast.error("Accès réservé aux administrateurs.");
        await supabase.auth.signOut();
        void navigate({ to: "/me" });
        return;
      }
      setEmail(data.user.email ?? null);
      setReady(true);
    })();
    return () => { active = false; };
  }, [navigate]);

  if (!ready) return <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">Chargement…</div>;

  const selectTab = (value: string) => {
    setTab(value);
    setMobileOpen(false);
  };

  return (
    <div className="admin-shell min-h-dvh bg-slate-50/70">
      <aside className={"fixed inset-y-0 left-0 z-50 w-[min(272px,88vw)] border-r border-white/10 bg-[#0b1f18] text-ink-foreground transition-transform lg:translate-x-0 " + (mobileOpen ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex h-full min-w-0 flex-col shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div className="flex min-h-12 items-center rounded-lg bg-white px-2.5 py-1.5 shadow-sm ring-1 ring-white/10">
              <img src={LOGO_URL} alt="LIGHT TERRA GROUP" className="h-9 w-auto max-w-[210px] object-contain" />
            </div>
            <button type="button" className="rounded-md p-2 hover:bg-white/10 lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Fermer le menu">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs uppercase tracking-[0.16em] text-gold">Administration</p>
            <p className="mt-1 truncate text-xs text-ink-foreground/60">{email}</p>
          </div>
          <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 pb-3">
            <a href="/mail" className="mx-1 mb-2 flex items-center gap-2 rounded-lg border border-emerald-300/20 bg-emerald-400/10 px-3 py-2.5 text-sm font-medium text-emerald-50 transition hover:border-emerald-200/40 hover:bg-emerald-400/20"><Mail className="h-4 w-4" /> Messagerie professionnelle <span className="ml-auto text-[10px] text-emerald-200">↗</span></a>
            <a href="/reunion" className="mx-1 mb-2 flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3 py-2.5 text-sm font-medium text-white transition hover:bg-white/15"><Video className="h-4 w-4" /> Visioconférence <span className="ml-auto text-[10px] text-white/60">↗</span></a>
            <SidebarItem active={tab === "dashboard"} onClick={() => selectTab("dashboard")}>Tableau de bord</SidebarItem>
            <SidebarItem active={tab === "messages"} onClick={() => selectTab("messages")}>Demandes</SidebarItem>
            <SidebarItem active={tab === "appointments"} onClick={() => selectTab("appointments")}><CalendarDays className="mr-2 h-4 w-4" />Agenda & rendez-vous</SidebarItem>
            <SidebarItem active={tab === "company_info"} onClick={() => selectTab("company_info")}>Paramètres — identité & logo</SidebarItem>
            {[...TABLES, ...AI_ADMIN_DEFS].filter((t) => t.key !== "company_info").map((t) => <SidebarItem key={t.key} active={tab === t.key} onClick={() => selectTab(t.key)}>{t.label}</SidebarItem>)}
          </nav>
          <div className="border-t border-white/10 p-4">
            <Button variant="outline" className="w-full border-white/20 bg-transparent text-ink-foreground hover:bg-white/10" onClick={async () => { await supabase.auth.signOut(); void navigate({ to: "/me" }); }}>
              Déconnexion
            </Button>
          </div>
        </div>
      </aside>

      {mobileOpen ? <button type="button" className="fixed inset-0 z-40 bg-black/50 lg:hidden" aria-label="Fermer le menu" onClick={() => setMobileOpen(false)} /> : null}

      <div className="lg:pl-[272px]">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
          <div className="flex min-w-0 items-center justify-between gap-3 px-2.5 py-2 sm:px-4 sm:py-2.5 lg:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <button type="button" className="rounded-md border border-border p-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Ouvrir le menu">
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">LT GROUP</p>
                <h1 className="min-w-0 break-words text-sm font-semibold sm:text-lg">{tab === "dashboard" ? "Tableau de bord" : tab === "messages" ? "Demandes" : tab === "appointments" ? "Agenda & rendez-vous" : [...TABLES, ...AI_ADMIN_DEFS].find((t) => t.key === tab)?.label ?? "Administration"}</h1>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1680px] min-w-0 overflow-x-hidden px-2.5 py-3 sm:px-4 sm:py-4 lg:px-6">
          {tab === "dashboard" ? <DashboardOverview onSelect={selectTab} /> : tab === "messages" ? <MessagesPanel /> : tab === "appointments" ? <AppointmentAdminPanel /> : <CrudPanel def={[...TABLES, ...AI_ADMIN_DEFS].find((t) => t.key === tab)!} />}
        </main>
      </div>
    </div>
  );
}

function SidebarItem({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={"group flex w-full items-center rounded-xl px-3 py-2.5 text-left text-sm transition-all " + (active ? "bg-gold text-ink font-semibold shadow-lg shadow-gold/10" : "text-ink-foreground/70 hover:bg-white/8 hover:text-white")}
    >
      {children}
    </button>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        active
          ? "rounded-full bg-gold px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-ink"
          : "rounded-full border border-border px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground hover:text-foreground"
      }
    >
      {children}
    </button>
  );
}

type Message = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  company: string | null;
  request_type: string;
  subject: string | null;
  project_type: string | null;
  budget_range: string | null;
  desired_date: string | null;
  message: string;
  status: string;
  admin_reply: string | null;
  replied_at: string | null;
  created_at: string;
};

function DashboardOverview({ onSelect }: { onSelect: (key: string) => void }) {
  const queries = [
    ["Demandes", "messages"],
    ["Rendez-vous", "appointments"],
    ["Accueil — visuels", "hero_slides"],
    ["Pôles d'activité", "activities"],
    ["Vidéos accueil", "intro_videos"],
    ["Actualités", "news"],
    ["Projets", "projects"],
    ["Photos & vidéos", "media_items"],
    ["Témoignages", "testimonials"],
    ["Partenaires", "partners"],
    ["Informations du groupe", "company_info"],
    ["Visiteurs de Raï", "ai_visitors"],
    ["Conversations de Raï", "ai_conversations"],
    ["Messages de Raï", "ai_conversation_messages"],
  ] as const;
  return (
    <div className="space-y-4">
      <div>
        <p className="eyebrow">Vue d'ensemble</p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight">Bienvenue dans votre espace d’administration</h2>
        <p className="mt-1 max-w-3xl text-xs text-slate-500">Gérez les contenus, les demandes et les paramètres du site depuis un espace centralisé.</p>
      </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <a href="/mail" className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"><Mail className="h-5 w-5"/> Messagerie professionnelle <span className="ml-auto">↗</span></a>
        <button type="button" onClick={() => onSelect("appointments")} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-3 text-left text-sm font-semibold hover:border-gold"><CalendarDays className="h-5 w-5"/> Agenda de l’équipe <span className="ml-auto">→</span></button>
        <a href="/reunion" className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold hover:border-gold"><Video className="h-5 w-5"/> Visioconférence <span className="ml-auto">↗</span></a>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
        {queries.map(([label, key]) => <DashboardCard key={key} label={label} table={key} onClick={() => onSelect(key)} />)}
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <p className="text-sm font-semibold">Flux de publication</p>
        <p className="mt-1 text-sm text-slate-500">Les éléments publiés apparaissent automatiquement sur les sections publiques correspondantes.</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <div className="rounded-lg bg-slate-50 p-2"><p className="text-xs uppercase tracking-wider text-slate-400">1</p><p className="mt-1 text-sm font-medium">Téléverser</p></div>
          <div className="rounded-lg bg-slate-50 p-2"><p className="text-xs uppercase tracking-wider text-slate-400">2</p><p className="mt-1 text-sm font-medium">Activer / publier</p></div>
          <div className="rounded-lg bg-slate-50 p-2"><p className="text-xs uppercase tracking-wider text-slate-400">3</p><p className="mt-1 text-sm font-medium">Visible sur le site</p></div>
        </div>
      </div>
    </div>
  );
}
function DashboardCard({ label, table, onClick }: { label: string; table: TableDef["table"] | "messages" | "appointments"; onClick?: () => void }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["admin", "count", table],
    queryFn: async () => {
      const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true });
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
  });
  const value = isLoading ? "…" : isError ? "!" : String(data ?? 0);
  const detail = isError ? (error instanceof Error ? error.message : "Erreur de connexion") : "élément(s) — ouvrir";
  return (
    <button type="button" onClick={onClick} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-gold/60 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-gold">
      <span className="min-w-0"><span className="block truncate text-xs font-medium text-slate-600">{label}</span><span className="mt-0.5 block truncate text-[10px] text-slate-400">{detail}</span></span>
      <span className={"shrink-0 text-xl font-semibold tabular-nums " + (isError ? "text-red-600" : "")}>{value}</span>
    </button>
  );
}


type AppointmentAdminRow = { id: string; full_name: string; email: string; phone: string; company: string | null; subject: string; message: string | null; starts_at: string; ends_at: string; status: string; admin_note: string | null };

function AppointmentAdminPanel() {
  const qc = useQueryClient();
  const [weeklyHours, setWeeklyHours] = useState<Record<string, Array<{ start: string; end: string }>>>({});
  const [bookingFilter, setBookingFilter] = useState<"all" | "pending" | "confirmed" | "upcoming" | "closed">("all");
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [rescheduleFor, setRescheduleFor] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("09:00");
  const [rescheduleDuration, setRescheduleDuration] = useState(30);
  const [rescheduleNote, setRescheduleNote] = useState("");
  const weekDays = [{ key: "1", label: "Lundi" }, { key: "2", label: "Mardi" }, { key: "3", label: "Mercredi" }, { key: "4", label: "Jeudi" }, { key: "5", label: "Vendredi" }, { key: "6", label: "Samedi" }, { key: "0", label: "Dimanche" }];
  const updateDayHours = (day: string, ranges: Array<{ start: string; end: string }>) => setWeeklyHours((current) => ({ ...current, [day]: ranges }));
  const { data: bookings = [], isLoading } = useQuery<AppointmentAdminRow[]>({
    queryKey: ["admin", "appointments"],
    queryFn: async () => {
      const { data, error } = await supabase.from("appointments").select("*").order("starts_at", { ascending: true }).limit(250);
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: settings, isLoading: settingsLoading, isError: settingsIsError, error: settingsError } = useQuery({
    queryKey: ["admin", "appointment-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("appointment_settings").select("*").eq("id", true).single();
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    if (settings?.weekly_hours) {
      const value = settings.weekly_hours as Record<string, Array<{ start: string; end: string }>>;
      setWeeklyHours(value);
    }
  }, [settings?.weekly_hours]);
  const decide = useMutation({
    mutationFn: async ({ id, status, starts_at, ends_at, admin_note }: { id: string; status: "confirmed" | "declined" | "cancelled" | "reschedule"; starts_at?: string; ends_at?: string; admin_note?: string }) => {
      const { data, error } = await supabase.functions.invoke("ltgroup-mail", { body: { action: "appointment_decision", appointment_id: id, status, starts_at, ends_at, admin_note } });
      if (error) {
        if ("context" in error && error.context instanceof Response) {
          const detail = await error.context.clone().json().catch(() => null);
          throw new Error(detail?.message || error.message || "Action sur le rendez-vous impossible.");
        }
        throw error;
      }
      if (!data?.ok) throw new Error(data?.message || "Décision impossible.");
      return data as { message?: string; visitorNotified?: boolean; teamNotified?: boolean };
    },
    onSuccess: (result) => {
      toast.success(result.message || "Rendez-vous mis à jour.");
      setRescheduleFor(null);
      setRescheduleNote("");
      void qc.invalidateQueries({ queryKey: ["admin", "appointments"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const saveSettings = useMutation({
    mutationFn: async (form: FormData) => {
      let weekly: Json;
      try { weekly = JSON.parse(String(form.get("weekly_hours") || "{}")); } catch { throw new Error("Le planning hebdomadaire doit être un JSON valide."); }
      if (!weekly || typeof weekly !== "object" || Array.isArray(weekly)) throw new Error("Format de planning invalide.");
      const payload = {
        slot_duration_minutes: Number(form.get("slot_duration_minutes")),
        min_notice_hours: Number(form.get("min_notice_hours")),
        max_days_ahead: Number(form.get("max_days_ahead")),
        public_meeting_url: String(form.get("public_meeting_url") || "").trim() || null,
        weekly_hours: weekly,
        updated_at: new Date().toISOString(),
      };
      const { error } = await supabase.from("appointment_settings").update(payload).eq("id", true);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Paramètres de l’agenda enregistrés."); void qc.invalidateQueries({ queryKey: ["admin", "appointment-settings"] }); void qc.invalidateQueries({ queryKey: ["appointment-slots"] }); },
    onError: (error: Error) => toast.error(error.message),
  });
  const dateLabel = (value: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Abidjan" }).format(new Date(value));
  const pending = bookings.filter((b) => b.status === "pending").length;
  const confirmed = bookings.filter((b) => b.status === "confirmed").length;
  const filteredBookings = bookings.filter((booking) => bookingFilter === "all" || (bookingFilter === "pending" && booking.status === "pending") || (bookingFilter === "confirmed" && booking.status === "confirmed") || (bookingFilter === "upcoming" && booking.status === "confirmed" && new Date(booking.starts_at).getTime() >= Date.now()) || (bookingFilter === "closed" && ["declined", "cancelled", "completed"].includes(booking.status)));
  const mondayOffset = (new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay() + 6) % 7;
  const calendarDays = Array.from({ length: 42 }, (_, index) => new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), index - mondayOffset + 1));
  const monthLabel = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(calendarMonth);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><p className="eyebrow">Planification</p><h2 className="mt-1 text-xl font-semibold sm:text-2xl">Agenda & rendez-vous</h2><p className="mt-1 text-xs text-muted-foreground">Gérez les demandes, les confirmations et les disponibilités.</p></div>
        <a href="/rendez-vous" target="_blank" rel="noreferrer" className="rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-muted">Voir la page publique ↗</a>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="flex items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 shadow-sm"><p className="text-[10px] uppercase tracking-wide text-muted-foreground">En attente</p><p className="text-xl font-semibold tabular-nums">{pending}</p></div>
        <div className="flex items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 shadow-sm"><p className="text-[10px] uppercase tracking-wide text-muted-foreground">Confirmés</p><p className="text-xl font-semibold tabular-nums">{confirmed}</p></div>
        <div className="flex items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 shadow-sm"><p className="text-[10px] uppercase tracking-wide text-muted-foreground">Total</p><p className="text-xl font-semibold tabular-nums">{bookings.length}</p></div>
      </div>
      <details className="group rounded-xl border border-gold/30 bg-white p-3 shadow-sm sm:p-4">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 items-center gap-2"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gold/10 text-gold-deep transition group-open:rotate-90">›</span><span><span className="block text-sm font-semibold">Disponibilités et règles de réservation</span><span className="block text-[11px] text-muted-foreground">Configurer les jours, les heures et les règles · Abidjan (GMT)</span></span></span>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800">{weekDays.filter((day) => (weeklyHours[day.key] ?? []).length > 0).length} jours ouverts</span>
        </summary>
        <div className="mt-3 border-t border-border/70 pt-3">
        {settings ? <form className="mt-3 grid gap-3 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); saveSettings.mutate(new FormData(e.currentTarget)); }}>
          <label className="text-xs">Durée d’un rendez-vous (minutes)<input name="slot_duration_minutes" type="number" min="15" max="180" defaultValue={settings.slot_duration_minutes} className={field + " mt-1"} /></label>
          <label className="text-xs">Délai minimum (heures)<input name="min_notice_hours" type="number" min="0" max="720" defaultValue={settings.min_notice_hours} className={field + " mt-1"} /></label>
          <label className="text-xs">Réservation jusqu’à (jours)<input name="max_days_ahead" type="number" min="1" max="365" defaultValue={settings.max_days_ahead} className={field + " mt-1"} /></label>
          <input type="hidden" name="weekly_hours" value={JSON.stringify(weeklyHours)} />
          <label className="text-xs sm:col-span-3">Lien de visioconférence pour les rendez-vous publics<input name="public_meeting_url" type="url" defaultValue={settings.public_meeting_url ?? ""} placeholder="https://ltgroup-ci.com/reunion?room=…" className={field + " mt-1"} /><span className="mt-1 block text-[10px] text-muted-foreground">Ce lien sera inclus dans l’e-mail de confirmation des rendez-vous validés.</span></label>
          <div className="sm:col-span-3">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div><h4 className="text-sm font-semibold">Jours et heures d’ouverture</h4><p className="text-xs text-muted-foreground">Activez les jours travaillés et définissez les plages horaires. Aucun code ni format technique à saisir.</p></div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800">{weekDays.filter((day) => (weeklyHours[day.key] ?? []).length > 0).length} jours ouverts</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {weekDays.map((day) => {
                const ranges = weeklyHours[day.key] ?? [];
                const opened = ranges.length > 0;
                return <div key={day.key} className={"rounded-lg border p-2 transition " + (opened ? "border-gold/60 bg-gold/[0.045]" : "border-border bg-muted/20")}>
                  <div className="flex items-center justify-between gap-3">
                    <label className="flex min-w-0 items-center gap-2.5 text-sm font-semibold">
                      <input type="checkbox" checked={opened} onChange={(event) => updateDayHours(day.key, event.target.checked ? [{ start: "08:00", end: "17:00" }] : [])} className="h-4 w-4 accent-[#cda64f]" />
                      {day.label}
                    </label>
                    <span className={"text-[11px] font-medium " + (opened ? "text-emerald-700" : "text-muted-foreground")}>{opened ? "Ouvert" : "Fermé"}</span>
                  </div>
                  {opened ? <div className="mt-3 space-y-2">
                    {ranges.map((range, index) => <div key={index} className="grid grid-cols-2 gap-2">
                      <label className="min-w-0 text-[11px] font-medium text-muted-foreground">De<input aria-label={day.label + " heure de début"} type="time" value={range.start} onChange={(event) => updateDayHours(day.key, ranges.map((item, i) => i === index ? { ...item, start: event.target.value } : item))} className={field + " mt-1 min-w-0 px-2 py-2 text-base tabular-nums"} /></label>
                      <label className="min-w-0 text-[11px] font-medium text-muted-foreground">À<input aria-label={day.label + " heure de fin"} type="time" value={range.end} onChange={(event) => updateDayHours(day.key, ranges.map((item, i) => i === index ? { ...item, end: event.target.value } : item))} className={field + " mt-1 min-w-0 px-2 py-2 text-base tabular-nums"} /></label>
                      <button type="button" aria-label={"Supprimer la plage " + day.label} onClick={() => updateDayHours(day.key, ranges.filter((_, i) => i !== index))} className="col-span-2 justify-self-end rounded-lg border px-3 py-1.5 text-xs text-muted-foreground hover:border-red-300 hover:text-red-600">Retirer</button>
                    </div>)}
                    <button type="button" onClick={() => updateDayHours(day.key, [...ranges, { start: "13:00", end: "17:00" }])} className="w-full rounded-lg border border-dashed border-gold/50 px-2 py-2 text-left text-xs font-semibold text-gold-deep hover:bg-gold/5">+ Ajouter une plage horaire</button>
                  </div> : <p className="mt-2 text-xs text-muted-foreground">Aucune réservation ce jour.</p>}
                </div>;
              })}
            </div>
          </div>
          <div className="sm:col-span-3"><Button type="submit" size="sm" variant="gold" disabled={saveSettings.isPending}>{saveSettings.isPending ? "Enregistrement…" : "Enregistrer les disponibilités"}</Button></div>
        </form> : settingsIsError ? <div role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">Impossible de charger les horaires et règles de réservation : {settingsError instanceof Error ? settingsError.message : "Erreur inconnue."}. Vérifiez les droits d’accès à la configuration de l’agenda.</div> : settingsLoading ? <p className="mt-3 text-xs text-muted-foreground">Chargement des paramètres…</p> : <p className="mt-3 text-xs text-red-700">Les paramètres de réservation sont introuvables. Aucun horaire n’a été modifié.</p>}
        </div>
      </details>
      <section>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Agenda de l’équipe</h3><span className="text-xs text-muted-foreground">{bookings.length} rendez-vous</span></div>
        <div className="mb-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-2"><div><p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Calendrier de l’équipe</p><h3 className="text-sm font-semibold capitalize">{monthLabel}</h3></div><div className="flex gap-1"><button type="button" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()-1,1))} className="rounded-lg border px-3 py-1 text-lg">‹</button><button type="button" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,1))} className="rounded-lg border px-3 py-1 text-lg">›</button><button type="button" onClick={() => setCalendarMonth(new Date(new Date().getFullYear(),new Date().getMonth(),1))} className="rounded-lg border px-2 py-1 text-[10px]">Aujourd’hui</button></div></div>
        <div className="grid grid-cols-7 gap-1 text-center">{["Lun","Mar","Mer","Jeu","Ven","Sam","Dim"].map(day=><span key={day} className="py-1 text-[10px] font-semibold text-muted-foreground">{day}</span>)}</div>
        <div className="grid grid-cols-7 gap-1">{calendarDays.map((day,index)=>{const items=bookings.filter(b=>new Date(b.starts_at).toDateString()===day.toDateString());const sameMonth=day.getMonth()===calendarMonth.getMonth();return <div key={index} className={"min-h-[58px] overflow-hidden rounded-lg border p-1 "+(sameMonth?"border-slate-200 bg-white":"border-transparent bg-slate-50")}><div className={"mb-1 text-right text-[10px] "+(sameMonth?"font-semibold text-slate-700":"text-slate-300")}>{day.getDate()}</div>{items.slice(0,2).map(item=><div key={item.id} title={item.full_name} className={"mb-0.5 truncate rounded px-1 py-0.5 text-[8px] "+(item.status==="confirmed"?"bg-emerald-100 text-emerald-800":item.status==="pending"?"bg-amber-100 text-amber-800":"bg-slate-100 text-slate-600")}>{new Date(item.starts_at).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})} {item.full_name}</div>)}{items.length>2?<p className="text-[8px] text-muted-foreground">+{items.length-2}</p>:null}</div>})}</div>
      </div>
      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
          {([{key:"all",label:"Tous"},{key:"upcoming",label:"À venir"},{key:"pending",label:"En attente"},{key:"confirmed",label:"Confirmés"},{key:"closed",label:"Clos / refusés"}] as const).map((item) => <button key={item.key} type="button" onClick={() => setBookingFilter(item.key)} className={"shrink-0 rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition " + (bookingFilter === item.key ? "border-[#293b30] bg-[#293b30] text-white" : "border-[#aeb8b1] bg-white text-[#35443a] hover:bg-[#edf0ed]")}>{item.label}</button>)}
        </div>
        {isLoading ? <p className="text-sm text-muted-foreground">Chargement…</p> : bookings.length ? <div className="grid max-h-[52dvh] gap-2 overflow-y-auto pr-1">
          {filteredBookings.map((booking) => <article key={booking.id} className="rounded-lg border bg-white p-2.5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0"><p className="text-sm font-semibold">{booking.full_name}</p><p className="mt-0.5 break-all text-xs text-muted-foreground">{booking.email} · {booking.phone}</p><p className="mt-2 text-xs font-semibold text-foreground">{dateLabel(booking.starts_at)}</p><p className="mt-1 text-xs text-muted-foreground">{booking.subject}{booking.company ? " · " + booking.company : ""}</p>{booking.message ? <p className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground">{booking.message}</p> : null}</div>
              <span className={"rounded-full px-2.5 py-1 text-[10px] font-semibold " + (booking.status === "confirmed" ? "bg-emerald-50 text-emerald-800" : booking.status === "pending" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600")}>{booking.status === "pending" ? "En attente" : booking.status === "confirmed" ? "Confirmé" : booking.status === "declined" ? "Refusé" : booking.status === "cancelled" ? "Annulé" : "Terminé"}</span>
            </div>
            {booking.admin_note ? <p className="mt-2 rounded-lg bg-muted/60 p-2 text-xs">{booking.admin_note}</p> : null}
            {booking.status === "pending" ? <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="gold" disabled={decide.isPending} onClick={() => decide.mutate({ id: booking.id, status: "confirmed" })}>Accepter & confirmer</Button><Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => decide.mutate({ id: booking.id, status: "declined" })}>Refuser</Button></div> : booking.status === "confirmed" ? <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => { setRescheduleFor(rescheduleFor === booking.id ? null : booking.id); setRescheduleDate(new Date(booking.starts_at).toISOString().slice(0,10)); setRescheduleTime(new Date(booking.starts_at).toISOString().slice(11,16)); setRescheduleDuration(Math.max(15, Math.round((new Date(booking.ends_at).getTime()-new Date(booking.starts_at).getTime())/60000) || 30)); setRescheduleNote(""); }}>Proposer un autre créneau</Button><Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => decide.mutate({ id: booking.id, status: "cancelled" })}>Annuler le rendez-vous</Button></div> : null}
            {booking.status === "confirmed" && rescheduleFor === booking.id && <form className="mt-3 grid gap-2 rounded-lg border border-gold/40 bg-[#fbfaf6] p-3 sm:grid-cols-3" onSubmit={(event) => { event.preventDefault(); const start = new Date(rescheduleDate + "T" + rescheduleTime + ":00+00:00"); if (!Number.isFinite(start.getTime())) { toast.error("Date ou heure invalide."); return; } const finish = new Date(start.getTime() + rescheduleDuration * 60000); if (start <= new Date()) { toast.error("Choisissez un créneau futur."); return; } decide.mutate({ id: booking.id, status: "reschedule", starts_at: start.toISOString(), ends_at: finish.toISOString(), admin_note: rescheduleNote }); }}>
              <label className="text-[11px] font-medium text-slate-700">Nouvelle date<input required type="date" value={rescheduleDate} onChange={(event) => setRescheduleDate(event.target.value)} className={field + " mt-1 w-full"} /></label>
              <label className="text-[11px] font-medium text-slate-700">Nouvelle heure<input required type="time" value={rescheduleTime} onChange={(event) => setRescheduleTime(event.target.value)} className={field + " mt-1 w-full"} /></label>
              <label className="text-[11px] font-medium text-slate-700">Durée (minutes)<input required type="number" min="15" max="180" step="15" value={rescheduleDuration} onChange={(event) => setRescheduleDuration(Number(event.target.value))} className={field + " mt-1 w-full"} /></label>
              <label className="text-[11px] font-medium text-slate-700 sm:col-span-3">Message au client (facultatif)<input value={rescheduleNote} onChange={(event) => setRescheduleNote(event.target.value)} placeholder="Expliquez brièvement le changement proposé…" className={field + " mt-1 w-full"} /></label>
              <div className="flex flex-wrap gap-2 sm:col-span-3"><Button type="submit" size="sm" variant="gold" disabled={decide.isPending}>{decide.isPending ? "Enregistrement…" : "Enregistrer et proposer"}</Button><Button type="button" size="sm" variant="outline" onClick={() => setRescheduleFor(null)}>Fermer</Button></div>
              <p className="text-[10px] text-slate-500 sm:col-span-3">Le nouveau créneau sera réservé en attente du retour du client. Les chevauchements avec d’autres rendez-vous sont refusés.</p>
            </form>}
          </article>)}
        </div> : <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">Aucune demande de rendez-vous pour le moment.</div>}
      </section>
    </div>
  );
}

function MessagesPanel() {
  const qc = useQueryClient();
  const reply = useServerFn(replyToMessage);
  const [openId, setOpenId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [filter, setFilter] = useState<"all" | "nouveau" | "traite" | "devis" | "contact">("all");

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "messages"],
    queryFn: async (): Promise<Message[]> => {
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as Message[];
    },
  });

  const send = useMutation({
    mutationFn: async (vars: { messageId: string; reply: string }) => reply({ data: vars }),
    onSuccess: (res) => {
      toast.success(res.message);
      setOpenId(null);
      setText("");
      void qc.invalidateQueries({ queryKey: ["admin", "messages"] });
    },
    onError: (error: Error) => toast.error(error.message || "La réponse n'a pas pu être envoyée."),
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;
  const all = data ?? [];
  const counts = { all: all.length, nouveau: all.filter((m) => m.status !== "traite").length, traite: all.filter((m) => m.status === "traite").length, devis: all.filter((m) => m.request_type === "devis").length, contact: all.filter((m) => m.request_type === "contact").length };
  const list = all.filter((m) => filter === "all" ? true : filter === "nouveau" ? m.status !== "traite" : filter === "traite" ? m.status === "traite" : m.request_type === filter);
  const labels = { all: "Toutes", nouveau: "À traiter", traite: "Répondues", devis: "Devis", contact: "Contact" } as const;

  return (
    <div className="min-w-0 space-y-2">
      <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
        {(Object.keys(labels) as Array<keyof typeof labels>).map((k) => (
          <TabButton key={k} active={filter === k} onClick={() => setFilter(k)}>{labels[k]} ({counts[k]})</TabButton>
        ))}
      </div>
      {list.length === 0 ? <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">Aucune demande dans cette catégorie.</p> : null}
      {list.map((m) => (
        <article key={m.id} className="min-w-0 rounded-xl border border-border bg-card p-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 break-words">
              <h3 className="text-sm">
                {m.full_name}{" "}
                <span className="text-xs uppercase tracking-[0.14em] text-gold-deep">
                  {m.request_type}
                </span>
              </h3>
              <p className="text-xs text-muted-foreground">{formatDateFr(m.created_at)}</p>
            </div>
            <span className={"shrink-0 rounded-full px-3 py-1 text-xs font-semibold " + (m.status === "traite" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800")}>{m.status === "traite" ? "Répondue" : "À traiter"}</span>
          </div>

          <dl className="mt-2 grid min-w-0 gap-x-3 gap-y-1 break-words text-xs sm:grid-cols-2">
            <Info label="E-mail" value={m.email} href={`mailto:${m.email}`} />
            {m.phone ? (
              <Info label="Téléphone" value={m.phone} href={`tel:${m.phone.replace(/\s/g, "")}`} />
            ) : null}
            {m.company ? <Info label="Structure" value={m.company} /> : null}
            {m.project_type ? <Info label="Type de projet" value={m.project_type} /> : null}
            {m.budget_range ? <Info label="Budget" value={m.budget_range} /> : null}
            {m.desired_date ? <Info label="Date souhaitée" value={m.desired_date} /> : null}
          </dl>

          <p className="mt-2 whitespace-pre-line break-words rounded-lg bg-slate-50 p-2.5 text-xs leading-5 text-muted-foreground">
            {m.message}
          </p>

          {m.admin_reply ? (
            <div className="mt-2 rounded-lg border border-gold/40 bg-muted p-2.5 text-xs">
              <p className="text-xs uppercase tracking-[0.14em] text-gold-deep">
                Réponse envoyée {m.replied_at ? `le ${formatDateFr(m.replied_at)}` : ""}
              </p>
              <p className="mt-2 whitespace-pre-line">{m.admin_reply}</p>
            </div>
          ) : null}

          {openId === m.id ? (
            <div className="mt-4">
              <textarea
                rows={3}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Votre réponse…"
                className={field}
              />
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Button
                  variant="gold"
                  disabled={send.isPending || text.trim().length < 2}
                  onClick={() => send.mutate({ messageId: m.id, reply: text.trim() })}
                >
                  {send.isPending ? "Envoi…" : "Envoyer la réponse"}
                </Button>
                <Button variant="outline" onClick={() => setOpenId(null)}>
                  Annuler
                </Button>
              </div>
            </div>
          ) : (
            <Button
              className="mt-4"
              variant="gold"
              size="sm"
              onClick={() => {
                setOpenId(m.id);
                setText(m.admin_reply ?? "");
              }}
            >
              Répondre
            </Button>
          )}
        </article>
      ))}
    </div>
  );
}

function Info({ label, value, href }: { label: string; value: string; href?: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5">
        {href ? (
          <a href={href} className="text-gold-deep hover:underline">
            {value}
          </a>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}

function prepareEditingRow(def: TableDef, row: Row): Row {
  const next = { ...row };
  if ((def.table === "activities" || def.table === "projects" || def.table === "news") && !Array.isArray(next["media_urls"])) {
    const legacy: string[] = [];
    if (typeof next["image_url"] === "string" && next["image_url"]) legacy.push(next["image_url"]);
    if (typeof next["video_url"] === "string" && next["video_url"]) legacy.push(next["video_url"]);
    next["media_urls"] = legacy.map((url) => ({
      url,
      kind: /\.(mp4|webm|mov|m4v|ogg|ogv)(?:$|[?#])/i.test(url) ? "video" : "photo",
    }));
  }
  next["media_preview_urls"] = Array.isArray(next["media_urls"])
    ? (next["media_urls"] as Array<{ url?: string }>).map((item) => item.url).filter((url): url is string => Boolean(url))
    : [];
  return next;
}

function CrudPanel({ def }: { def: TableDef }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Row | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const queryKey = useMemo(() => ["admin", def.table], [def.table]);
  const optimizeNews = useServerFn(optimizeNewsForPublication);
  const { data, isLoading, isError, error } = useQuery({
    queryKey,
    queryFn: async (): Promise<Row[]> => {
      const { data, error } = await supabase.from(def.table).select("*").order(def.order.column, { ascending: def.order.ascending });
      if (error) throw new Error(error.message);
      return (data ?? []) as Row[];
    },
  });
  const { data: activities } = useQuery(activitiesQuery);
  const rows = data ?? [];
  const categoryOptions = (activities ?? []).map((a) => a.title);

  const save = useMutation({
    mutationFn: async (row: Row) => {
      const id = row["id"] as string | undefined;
      const payload: Row = {};
      for (const f of def.fields) payload[f.name] = row[f.name] ?? null;
      for (const f of def.fields) if (f.required && (payload[f.name] === null || payload[f.name] === undefined || payload[f.name] === "")) throw new Error("Le champ « " + f.label + " » est obligatoire.");

      if (def.table === "news" && payload["is_published"] === true) {
        const optimized = await optimizeNews({
          data: {
            title: String(payload["title"] ?? ""),
            excerpt: payload["excerpt"] == null ? null : String(payload["excerpt"]),
            content: String(payload["content"] ?? ""),
            slug: String(payload["slug"] ?? ""),
          },
        });
        payload["title"] = optimized.title;
        payload["excerpt"] = optimized.excerpt;
        payload["content"] = optimized.content;
        payload["slug"] = optimized.slug;
      }

      if (Array.isArray(payload["media_urls"])) {
        const media = payload["media_urls"] as Array<{ url: string; kind?: "photo" | "video"; poster?: string | null }>;
        payload["image_url"] = media.find((item) => item.kind !== "video")?.url ?? media[0]?.url ?? null;
        if (def.table === "news") {
          payload["video_url"] = media.find((item) => item.kind === "video")?.url ?? null;
          payload["video_poster_url"] = null;
        }
      }
      if ((def.table === "news" || def.table === "projects" || def.table === "activities") && !payload["slug"]) payload["slug"] = slugify(String(payload["title"] ?? ""));
      if (def.table === "activities" && payload["slug"]) payload["slug"] = slugify(String(payload["slug"]));
      if (def.table === "news") { payload["author"] = "LT Group"; if (!payload["published_at"]) payload["published_at"] = todayIsoDate(); }
      if (!id && (def.table === "projects" || def.table === "partners" || def.table === "media_items" || def.table === "intro_videos")) {
        const { data: firstRow } = await supabase.from(def.table).select("position").order("position", { ascending: true }).limit(1).maybeSingle();
        payload["position"] = firstRow?.position == null ? 0 : Number(firstRow["position"]) - 1;
      }
      const result = id
        ? await supabase.from(def.table).update(payload as never).eq("id", id).select("*").single()
        : await supabase.from(def.table).insert(payload as never).select("*").single();
      if (result.error) throw new Error(result.error.message);
      if (def.table === "news" && payload["is_published"] === true) {
        const { data: session } = await supabase.auth.getSession();
        const accessToken = session.session?.access_token;
        const publishedNewsId = String((result.data as Row | null)?.["id"] ?? id ?? "");
        if (accessToken && publishedNewsId) {
          try {
            await notifyNewsSubscribers({ data: { accessToken, newsId: publishedNewsId } });
          } catch (error) {
            console.error("Newsletter publication error", error);
            toast.error("Actualité enregistrée, mais l’envoi newsletter a échoué.");
          }
        }
      }
    },
    onSuccess: () => { toast.success(def.table === "news" ? "Actualité structurée et enregistrée." : "Enregistré."); setEditing(null); void qc.invalidateQueries({ queryKey }); void qc.invalidateQueries({ queryKey: companyQuery.queryKey }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from(def.table).delete().eq("id", id); if (error) throw new Error(error.message); },
    onSuccess: () => { toast.success("Supprimé."); void qc.invalidateQueries({ queryKey }); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;
  if (isError) return <div className="rounded-2xl border border-red-200 bg-red-50 p-5"><p className="font-medium text-red-800">Impossible de charger « {def.label} ».</p><p className="mt-2 text-sm text-red-700">{error instanceof Error ? error.message : "Erreur Supabase."}</p></div>;

  const labelFor = (f: FieldDef, value: unknown) => {
    if (f.kind === "boolean") return value ? "Oui" : "Non";
    if (f.name === "placement") return value === "hero_intro" ? "Hero — introduction / identité" : value === "home_showcase" ? "Accueil — carousel projets" : String(value ?? "—");
    return String(value ?? "—");
  };

  return (
    <div className="min-w-0">
      <div className="mb-2 flex flex-row flex-wrap items-center justify-between gap-2">
        <div><p className="eyebrow">{def.table === "testimonials" ? "Modération" : "Gestion de contenu"}</p><h2 className="mt-1 text-lg font-semibold sm:text-xl">{def.label}</h2><p className="mt-0.5 text-xs text-muted-foreground">{rows.length} élément{rows.length > 1 ? "s" : ""}</p></div>
        {def.create ? <Button variant="gold" size="sm" onClick={() => setEditing(newRowFor(def, rows))}>+ Ajouter</Button> : null}
      </div>

      <div className="hidden max-h-[calc(100dvh-150px)] overflow-auto rounded-xl border border-slate-200 bg-white shadow-sm xl:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-slate-50"><tr>{def.columns.map((column) => <th key={column} className="whitespace-nowrap px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{column.replaceAll("_", " ")}</th>)}<th className="px-4 py-3" /></tr></thead>
            <tbody>
              {rows.map((row) => <tr key={String(row["id"])} className="border-t border-slate-100 hover:bg-slate-50/70">{def.columns.map((column) => <td key={column} className="max-w-[280px] truncate px-3 py-2 text-xs">{typeof row[column] === "boolean" ? (row[column] ? "Oui" : "Non") : String(row[column] ?? "—")}</td>)}<td className="px-3 py-2"><div className="flex justify-end gap-1.5"><Button size="sm" variant="outline" onClick={() => setEditing(prepareEditingRow(def, row))}>{def.table === "testimonials" ? "Modérer" : "Modifier"}</Button>{def.table !== "testimonials" && def.table !== "company_info" ? <Button size="sm" variant="outline" onClick={() => { if (confirm("Supprimer cet élément ?")) remove.mutate(String(row["id"])); }}>Supprimer</Button> : null}</div></td></tr>)}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 xl:hidden">
        {rows.map((row) => <div key={String(row["id"])} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="space-y-1">{def.columns.slice(0, 4).map((column) => <div key={column} className="flex min-w-0 justify-between gap-4 text-sm"><span className="shrink-0 text-xs uppercase tracking-wide text-muted-foreground">{column.replaceAll("_", " ")}</span><span className="min-w-0 truncate text-right font-medium">{typeof row[column] === "boolean" ? (row[column] ? "Oui" : "Non") : String(row[column] ?? "—")}</span></div>)}</div>
          <div className="mt-2 flex flex-wrap gap-1.5"><Button size="sm" variant="outline" className="min-w-0 flex-1" onClick={() => setEditing(prepareEditingRow(def, row))}>Modifier</Button>{def.table !== "testimonials" && def.table !== "company_info" ? <Button size="sm" variant="outline" className="flex-1" onClick={() => { if (confirm("Supprimer cet élément ?")) remove.mutate(String(row["id"])); }}>Supprimer</Button> : null}</div>
        </div>)}
        {!rows.length ? <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">Aucun élément.</div> : null}
      </div>

      {editing ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/60 p-2 sm:p-6" role="dialog" aria-modal="true" aria-label={def.create && !editing["id"] ? "Ajouter" : "Modifier"}>
          <div className="my-1 flex max-h-[94dvh] w-full min-w-0 max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/30 bg-white shadow-2xl ring-1 ring-black/5 sm:my-0">
            <div className="flex min-w-0 items-center justify-between gap-3 border-b bg-white/95 px-3 py-2.5 sm:px-4 sm:py-3"><div className="min-w-0"><p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{def.create && !editing["id"] ? "Nouvel élément" : "Modification"}</p><h3 className="truncate text-base font-semibold sm:text-lg">{def.label}</h3></div><button type="button" onClick={() => setEditing(null)} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Fermer"><X className="h-5 w-5" /></button></div>
            <form className="grid min-h-0 min-w-0 auto-rows-min gap-2 overflow-x-hidden overflow-y-auto bg-slate-50/70 p-3 sm:grid-cols-2 sm:gap-2.5 sm:p-4" onSubmit={(e) => { e.preventDefault(); save.mutate(editing); }}>
              {def.table === "testimonials" ? <div className="rounded-xl bg-slate-50 p-4 text-sm sm:col-span-2"><p className="font-medium">{String(editing["author_name"] ?? "")}</p><p className="mt-1 text-muted-foreground">{String(editing["message"] ?? "")}</p></div> : null}
              {def.table === "company_info" ? <div className="min-w-0 rounded-xl border border-gold/40 bg-amber-50/60 p-4 text-sm sm:col-span-2"><p className="font-medium">Localisation du bureau</p><p className="mt-1 text-xs text-muted-foreground">Collez un lien Google Maps : la latitude et la longitude se remplissent automatiquement et la carte du site se met à jour.</p><input type="text" placeholder="https://maps.google.com/maps?q=5.3554,-3.9251" className={field} onChange={(e) => { const m = decodeURIComponent(e.target.value).match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/); if (m) { setEditing((current) => current ? { ...current, latitude: Number(m[1]), longitude: Number(m[2]) } : current); toast.success("Coordonnées détectées."); } }} />{editing["latitude"] != null && editing["longitude"] != null ? <a className="mt-2 inline-block text-xs font-semibold text-gold-deep underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${editing["latitude"]},${editing["longitude"]}`}>Vérifier sur Google Maps →</a> : null}</div> : null}
              {def.fields.map((f) => (
                <div key={f.name} className={"min-w-0 break-words " + (f.kind === "textarea" || f.kind === "file" ? "text-sm sm:col-span-2" : "text-sm")}>
                  <span className="font-medium">{f.label}{f.required ? " *" : ""}</span>
                  {f.kind === "textarea" ? <textarea rows={f.name === "content" || f.name === "description" ? 3 : 2} wrap="soft" className={field + " resize-y break-words"} value={String(editing[f.name] ?? "")} onChange={(e) => setEditing({ ...editing, [f.name]: e.target.value })} />
                  : f.kind === "boolean" ? <div className="mt-2 flex items-center gap-2"><input type="checkbox" checked={Boolean(editing[f.name])} onChange={(e) => setEditing({ ...editing, [f.name]: e.target.checked })} /><span className="text-xs text-muted-foreground">{editing[f.name] ? "Activé" : "Désactivé"}</span></div>
                  : f.kind === "select" ? <select className={field} value={String(editing[f.name] ?? "")} onChange={(e) => setEditing({ ...editing, [f.name]: e.target.value })}><option value="">—</option>{(f.name === "category" ? categoryOptions : f.options ?? []).map((o) => <option key={o} value={o}>{f.name === "placement" ? (o === "hero_intro" ? "Hero — introduction / identité" : "Accueil — carousel projets") : o}</option>)}</select>
                  : f.kind === "file" ? <div className="mt-1.5 rounded-xl border border-dashed border-slate-300 bg-white p-2">
                    <input
                      type="file"
                      accept={f.accept ?? "image/*,video/*"}
                      multiple={Boolean(f.multiple)}
                      className="block w-full max-w-full cursor-pointer text-xs file:mr-2 file:rounded-md file:border-0 file:bg-[#10251d] file:px-3 file:py-1.5 file:text-[11px] file:font-semibold file:text-white hover:file:bg-black"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files ?? []);
                        if (!files.length) return;
                        if (f.multiple && files.length > 5) {
                          toast.error("Vous pouvez sélectionner au maximum 5 photos/vidéos.");
                          e.currentTarget.value = "";
                          return;
                        }
                        setUploading(f.name);
                        try {
                          if (def.table === "company_info" && f.name === "logo_png_url") {
                            const file = files[0]!;
                            const brand = await generateBrandAssets(file);
                            setEditing((current) => current ? {
                              ...current,
                              logo_png_url: brand["brand/logo.png"],
                              logo_jpg_url: brand["brand/logo.jpg"],
                              logo_url: brand["brand/logo.png"],
                            } : current);
                            toast.success("Logo maître enregistré : PNG, JPG, favicon et image OG générés automatiquement.");
                          } else if (f.multiple) {
                            const previews = files.map((file) => URL.createObjectURL(file));
                            const uploaded: Array<{ url: string; kind: "photo" | "video" }> = [];
                            for (const file of files) {
                              const url = await uploadSiteFile(file, def.table === "news" ? "news" : def.table === "projects" ? "projects" : def.table === "activities" ? "activities" : def.table === "partners" ? "partners" : def.table === "intro_videos" ? "intro-videos" : "media");
                              uploaded.push({
                                url,
                                kind: file.type.startsWith("video/") ? "video" : "photo",
                              });
                            }
                            setEditing((current) => {
                              if (!current) return current;
                              const previous = Array.isArray(current["media_urls"]) ? current["media_urls"] as Array<{ url: string; kind?: "photo" | "video" }> : [];
                              const merged = [...previous, ...uploaded].slice(0, 5);
                              return { ...current, media_urls: merged, media_preview_urls: merged.map((item) => item.url) };
                            });
                            previews.forEach((url) => window.setTimeout(() => URL.revokeObjectURL(url), 1000));
                            toast.success("Médias ajoutés. Prévisualisation prête avant validation.");
                          } else {
                            const file = files[0]!;
                            const preview = URL.createObjectURL(file);
                            const url = await uploadSiteFile(file, def.table === "news" ? "news" : def.table === "projects" ? "projects" : def.table === "activities" ? "activities" : def.table === "partners" ? "partners" : def.table === "intro_videos" ? "intro-videos" : "media");
                            setEditing((current) => current ? { ...current, [f.name]: url, media_preview_urls: [preview] } : current);
                            toast.success("Fichier téléversé. Prévisualisation prête avant validation.");
                          }
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : "Téléversement impossible.");
                        } finally {
                          setUploading(null);
                          e.currentTarget.value = "";
                        }
                      }}
                    />
                    {uploading === f.name ? <p className="mt-2 text-xs text-muted-foreground">Téléversement…</p> : null}
                    {f.multiple ? (
                      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
                        {(Array.isArray(editing["media_urls"]) ? editing["media_urls"] as Array<{ url: string; kind?: "photo" | "video" }> : []).map((item, i) => (
                          <div key={item.url + i} className="group relative aspect-[4/3] min-w-0 overflow-hidden rounded-lg border bg-slate-100 shadow-sm">
                            {item.kind === "video" ? <video src={item.url} muted playsInline className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" /> : <img src={item.url} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />}
                            <button type="button" onClick={() => setEditing((current) => current ? { ...current, media_urls: (current["media_urls"] as Array<{ url: string; kind?: "photo" | "video" }>).filter((_, index) => index !== i) } : current)} className="absolute right-1 top-1 rounded-full bg-black/70 px-2 py-1 text-xs text-white">×</button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      editing[f.name] ? <div className="mt-2 max-w-[360px] overflow-hidden rounded-lg border bg-white p-1.5">{/\.(mp4|webm|mov|m4v|ogg|ogv)(?:$|[?#])/i.test(String(editing[f.name])) ? <video src={String(editing[f.name])} controls muted playsInline className="max-h-36 w-full rounded-md object-contain" /> : <img src={String(editing[f.name])} alt="" className="max-h-32 w-full rounded-md object-contain" />}<button type="button" className="mt-1 inline-flex text-[11px] font-medium text-destructive underline" onClick={() => setEditing((current) => current ? { ...current, [f.name]: null } : current)}>Retirer ce fichier</button></div> : <p className="mt-2 text-xs text-muted-foreground">Aucun fichier.</p>
                    )}
                  </div>
                  : <input type={f.kind === "number" ? "number" : "text"} step={f.kind === "number" ? "any" : undefined} className={field} value={String(editing[f.name] ?? "")} onChange={(e) => { const value = f.kind === "number" ? (e.target.value === "" ? null : Number(e.target.value)) : e.target.value; const next = { ...editing, [f.name]: value }; if ((def.table === "news" || def.table === "projects" || def.table === "activities") && f.name === "title" && !editing["id"]) next["slug"] = slugify(String(value ?? "")); setEditing(next); }} disabled={def.table === "news" && f.name === "author"} />}
                </div>
              ))}
              <div className="sticky bottom-0 -mx-3 flex flex-col gap-2 border-t bg-white/95 px-3 py-2.5 backdrop-blur sm:col-span-2 sm:-mx-4 sm:flex-row sm:px-4"><Button type="submit" className="w-full sm:w-auto" variant="gold" disabled={save.isPending || uploading !== null}>{save.isPending ? "Enregistrement…" : "Enregistrer"}</Button><Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setEditing(null)}>Annuler</Button></div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}