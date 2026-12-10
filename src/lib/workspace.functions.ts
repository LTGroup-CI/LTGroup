import { createServerFn } from "@tanstack/react-start";
import { createDecipheriv, createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

type MailSession = { email: string; password: string; exp?: number };

function openWorkspaceSession(token: string): MailSession {
  try {
    const secret = process.env["LTMAIL_SESSION_SECRET"];
    if (!secret) throw new Error("Service indisponible.");
    const raw = Buffer.from(token, "base64url");
    if (raw.length < 30) throw new Error("Session invalide.");
    const key = createHash("sha256").update(secret).digest();
    const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const clear = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
    const session = JSON.parse(clear) as MailSession;
    if (!session.email || !session.password || !session.email.toLowerCase().endsWith("@ltgroup-ci.com")) {
      throw new Error("Accès réservé aux comptes LT GROUP.");
    }
    if (session.exp && session.exp < Date.now()) throw new Error("Session expirée. Reconnectez-vous à LT Mail.");
    return session;
  } catch (error) {
    if (error instanceof Error && error.message.includes("Accès réservé")) throw error;
    throw new Error("Session LT Mail invalide ou expirée. Reconnectez-vous à LT Mail.");
  }
}

function workspaceDb(token: string) {
  openWorkspaceSession(token);
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) throw new Error("Le service Espace de travail n'est pas configuré.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

const tokenSchema = z.object({ token: z.string().min(20).max(10000) });
const itemTypes = ["folder", "document", "spreadsheet", "presentation", "file"] as const;
const itemSchema = z.object({
  token: z.string().min(20).max(10000),
  name: z.string().trim().min(1).max(180),
  item_type: z.enum(itemTypes),
  parent_id: z.string().uuid().nullable().optional(),
  content: z.record(z.string(), z.unknown()).optional(),
});

export const workspaceList = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ parent_id: z.string().uuid().nullable().optional() }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    let query = db.from("workspace_items")
      .select("id,name,item_type,parent_id,content,storage_path,mime_type,size_bytes,created_at,updated_at")
      .eq("owner_email", session.email.toLowerCase())
      .order("updated_at", { ascending: false });
    query = data.parent_id ? query.eq("parent_id", data.parent_id) : query.is("parent_id", null);
    const { data: items, error } = await query.limit(500);
    if (error) throw new Error("Impossible de charger l'espace de travail : " + error.message);
    return items ?? [];
  });

export const workspaceGet = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const { data: item, error } = await db.from("workspace_items")
      .select("id,name,item_type,parent_id,content,storage_path,mime_type,size_bytes,created_at,updated_at")
      .eq("id", data.id).eq("owner_email", session.email.toLowerCase()).single();
    if (error || !item) throw new Error("Document introuvable dans LT Workspace.");
    return item;
  });

export const workspaceCreate = createServerFn({ method: "POST" })
  .validator((data: unknown) => itemSchema.parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    if (data.parent_id) {
      const { data: parent, error: parentError } = await db.from("workspace_items").select("id,item_type").eq("id", data.parent_id).eq("owner_email", session.email.toLowerCase()).eq("item_type", "folder").single();
      if (parentError || !parent) throw new Error("Dossier de destination introuvable.");
    }
    const { data: item, error } = await db.from("workspace_items").insert({
      owner_email: session.email.toLowerCase(),
      name: data.name,
      item_type: data.item_type,
      parent_id: data.parent_id ?? null,
      content: data.content ?? {},
    }).select("id,name,item_type,parent_id,content,created_at,updated_at").single();
    if (error || !item) throw new Error("Impossible de créer cet élément : " + (error?.message || "erreur inconnue"));
    return item;
  });

export const workspaceSave = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({
    id: z.string().uuid(),
    name: z.string().trim().min(1).max(180).optional(),
    content: z.record(z.string(), z.unknown()),
  }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const ownerEmail = session.email.toLowerCase();
    const { data: previous, error: readError } = await db.from("workspace_items")
      .select("id,name,content").eq("id", data.id).eq("owner_email", ownerEmail).single();
    if (readError || !previous) throw new Error("Document introuvable ou accès refusé.");
    const nextName = data.name || previous.name;
    if (JSON.stringify(previous.content ?? {}) !== JSON.stringify(data.content) || previous.name !== nextName) {
      const { error: versionError } = await db.from("workspace_versions").insert({
        item_id: data.id, owner_email: ownerEmail, editor_email: ownerEmail,
        name: previous.name, content: previous.content ?? {},
      });
      if (versionError) throw new Error("Impossible de créer le point de restauration : " + versionError.message);
    }
    const update: Record<string, unknown> = { content: data.content, updated_at: new Date().toISOString() };
    if (data.name) update["name"] = data.name;
    const { data: item, error } = await db.from("workspace_items").update(update)
      .eq("id", data.id).eq("owner_email", ownerEmail)
      .select("id,name,item_type,parent_id,content,updated_at").single();
    if (error || !item) throw new Error("Impossible d'enregistrer les modifications : " + (error?.message || "document introuvable"));
    return item;
  });

export const workspaceRename = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ id: z.string().uuid(), name: z.string().trim().min(1).max(180) }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const { data: item, error } = await db.from("workspace_items").update({ name: data.name, updated_at: new Date().toISOString() })
      .eq("id", data.id).eq("owner_email", session.email.toLowerCase()).select("id,name,item_type").single();
    if (error || !item) throw new Error("Impossible de renommer cet élément.");
    return item;
  });

export const workspaceDelete = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const { data: item, error: readError } = await db.from("workspace_items")
      .select("id,item_type,storage_path").eq("id", data.id).eq("owner_email", session.email.toLowerCase()).single();
    if (readError || !item) throw new Error("Élément introuvable ou accès refusé.");
    if (item.item_type === "folder") {
      const { count, error } = await db.from("workspace_items").select("id", { count: "exact", head: true }).eq("parent_id", data.id).eq("owner_email", session.email.toLowerCase());
      if (error) throw new Error("Impossible de vérifier le contenu du dossier.");
      if ((count ?? 0) > 0) throw new Error("Ce dossier n'est pas vide. Déplacez ou supprimez d'abord son contenu.");
    }
    if (item.storage_path) {
      const { error } = await db.storage.from("lt-drive").remove([item.storage_path]);
      if (error) throw new Error("Impossible de supprimer le fichier du Drive : " + error.message);
    }
    const { error } = await db.from("workspace_items").delete().eq("id", data.id).eq("owner_email", session.email.toLowerCase());
    if (error) throw new Error("Impossible de supprimer cet élément : " + error.message);
    return { ok: true as const };
  });

export const driveUpload = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({
    name: z.string().trim().min(1).max(180),
    mime_type: z.string().max(180).default("application/octet-stream"),
    parent_id: z.string().uuid().nullable().optional(),
    base64: z.string().min(1).max(6_000_000),
  }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    if (data.parent_id) {
      const { data: parent, error: parentError } = await db.from("workspace_items").select("id,item_type").eq("id", data.parent_id).eq("owner_email", session.email.toLowerCase()).eq("item_type", "folder").single();
      if (parentError || !parent) throw new Error("Dossier de destination introuvable.");
    }
    const bytes = Buffer.from(data.base64, "base64");
    if (!bytes.length || bytes.length > 4 * 1024 * 1024) throw new Error("Fichier trop volumineux. Limite actuelle : 4 Mo par envoi.");
    const path = session.email.toLowerCase().replace(/[^a-z0-9@._-]/g, "_") + "/" + crypto.randomUUID() + "-" + data.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const { error: uploadError } = await db.storage.from("lt-drive").upload(path, bytes, { contentType: data.mime_type, upsert: false });
    if (uploadError) throw new Error("Envoi vers LT Drive impossible : " + uploadError.message);
    const { data: item, error } = await db.from("workspace_items").insert({
      owner_email: session.email.toLowerCase(), name: data.name, item_type: "file",
      parent_id: data.parent_id ?? null, storage_path: path, mime_type: data.mime_type, size_bytes: bytes.length,
    }).select("id,name,item_type,parent_id,mime_type,size_bytes,created_at,updated_at").single();
    if (error || !item) {
      await db.storage.from("lt-drive").remove([path]);
      throw new Error("Le fichier a été envoyé mais son enregistrement a échoué : " + (error?.message || "erreur inconnue"));
    }
    return item;
  });

export const driveDownload = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const { data: item, error: readError } = await db.from("workspace_items")
      .select("name,storage_path,mime_type").eq("id", data.id).eq("owner_email", session.email.toLowerCase()).eq("item_type", "file").single();
    if (readError || !item?.storage_path) throw new Error("Fichier introuvable ou accès refusé.");
    const { data: signed, error } = await db.storage.from("lt-drive").createSignedUrl(item.storage_path, 90);
    if (error || !signed?.signedUrl) throw new Error("Impossible de préparer le téléchargement : " + (error?.message || "erreur inconnue"));
    return { url: signed.signedUrl, name: item.name, mime_type: item.mime_type };
  });


export const workspaceVersionList = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ item_id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const { data: versions, error } = await db.from("workspace_versions")
      .select("id,item_id,editor_email,name,created_at")
      .eq("item_id", data.item_id).eq("owner_email", session.email.toLowerCase())
      .order("created_at", { ascending: false }).limit(30);
    if (error) throw new Error("Impossible de charger l'historique : " + error.message);
    return versions ?? [];
  });

export const workspaceVersionRestore = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ version_id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const ownerEmail = session.email.toLowerCase();
    const { data: version, error: versionError } = await db.from("workspace_versions")
      .select("id,item_id,name,content").eq("id", data.version_id).eq("owner_email", ownerEmail).single();
    if (versionError || !version) throw new Error("Version introuvable ou accès refusé.");
    const { data: current, error: currentError } = await db.from("workspace_items")
      .select("id,name,content").eq("id", version.item_id).eq("owner_email", ownerEmail).single();
    if (currentError || !current) throw new Error("Document introuvable ou accès refusé.");
    const { error: snapshotError } = await db.from("workspace_versions").insert({
      item_id: current.id, owner_email: ownerEmail, editor_email: ownerEmail,
      name: current.name, content: current.content ?? {},
    });
    if (snapshotError) throw new Error("Impossible de sauvegarder l'état actuel avant restauration.");
    const { data: restored, error } = await db.from("workspace_items").update({
      name: version.name, content: version.content, updated_at: new Date().toISOString(),
    }).eq("id", current.id).eq("owner_email", ownerEmail)
      .select("id,name,item_type,parent_id,content,updated_at").single();
    if (error || !restored) throw new Error("Restauration impossible : " + (error?.message || "erreur inconnue"));
    return restored;
  });

export const workspaceCommentList = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ item_id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const { data: comments, error } = await db.from("workspace_comments")
      .select("id,item_id,author_email,body,created_at,resolved_at")
      .eq("item_id", data.item_id).eq("owner_email", session.email.toLowerCase())
      .order("created_at", { ascending: false }).limit(100);
    if (error) throw new Error("Impossible de charger les commentaires : " + error.message);
    return comments ?? [];
  });

export const workspaceCommentCreate = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({
    item_id: z.string().uuid(), body: z.string().trim().min(1).max(4000),
  }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const ownerEmail = session.email.toLowerCase();
    const { data: item, error: itemError } = await db.from("workspace_items")
      .select("id").eq("id", data.item_id).eq("owner_email", ownerEmail).single();
    if (itemError || !item) throw new Error("Document introuvable ou accès refusé.");
    const { data: comment, error } = await db.from("workspace_comments").insert({
      item_id: data.item_id, owner_email: ownerEmail, author_email: ownerEmail, body: data.body,
    }).select("id,item_id,author_email,body,created_at,resolved_at").single();
    if (error || !comment) throw new Error("Impossible d'ajouter le commentaire : " + (error?.message || "erreur inconnue"));
    return comment;
  });
