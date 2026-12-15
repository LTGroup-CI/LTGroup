import { createServerFn } from "@tanstack/react-start";
import { createDecipheriv } from "node:crypto";
import { ltmailSessionKey } from "./ltmail-session.server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

type MailSession = { email: string; password: string; exp?: number };

function openWorkspaceSession(token: string): MailSession {
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length < 30) throw new Error("Session invalide.");
    const key = ltmailSessionKey();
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
  const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
  // Accepte la clé secrète moderne Supabase (sb_secret_...) ou l'ancienne service_role.
  const key = process.env["SUPABASE_SECRET_KEY"] || process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) {
    console.error("LT Workspace configuration missing:", { urlConfigured: Boolean(url), serverKeyConfigured: Boolean(key) });
    throw new Error("Connexion Espace de travail indisponible : configuration serveur Supabase incomplète.");
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

type WorkspaceJson = string | number | boolean | null | WorkspaceJson[] | { [key: string]: WorkspaceJson };
type WorkspaceAccess = {
  item: {
    id: string; owner_email: string; item_type: string; name: string;
    content?: WorkspaceJson; storage_path?: string | null; mime_type?: string | null;
    parent_id?: string | null; updated_at?: string; created_at?: string; size_bytes?: number;
  };
  ownerEmail: string;
  permission: "owner" | "viewer" | "editor";
};

async function getWorkspaceAccess(db: ReturnType<typeof workspaceDb>, itemId: string, userEmail: string): Promise<WorkspaceAccess> {
  const email = userEmail.toLowerCase();
  const { data: item, error } = await db.from("workspace_items")
    .select("id,owner_email,item_type,name,content,parent_id,storage_path,mime_type,size_bytes,created_at,updated_at")
    .eq("id", itemId).single();
  if (error || !item) throw new Error("Document introuvable ou accès refusé.");
  const ownerEmail = String(item.owner_email).toLowerCase();
  if (ownerEmail === email) return { item, ownerEmail, permission: "owner" };
  const { data: membership, error: memberError } = await db.from("workspace_members")
    .select("permission").eq("item_id", itemId).eq("owner_email", ownerEmail).eq("member_email", email).maybeSingle();
  if (memberError || !membership) throw new Error("Document introuvable ou accès refusé.");
  return { item, ownerEmail, permission: membership.permission === "viewer" ? "viewer" : "editor" };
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
    const email = session.email.toLowerCase();
    let ownedQuery = db.from("workspace_items")
      .select("id,name,item_type,parent_id,content,storage_path,mime_type,size_bytes,created_at,updated_at")
      .eq("owner_email", email);
    ownedQuery = data.parent_id ? ownedQuery.eq("parent_id", data.parent_id) : ownedQuery.is("parent_id", null);
    const [ownedResult, sharedResult] = await Promise.all([
      ownedQuery.order("updated_at", { ascending: false }).limit(500),
      db.from("workspace_members").select("item_id,permission")
        .eq("member_email", email).limit(500),
    ]);
    if (ownedResult.error) throw new Error("Impossible de charger l'espace de travail : " + ownedResult.error.message);
    if (sharedResult.error) throw new Error("Impossible de charger les documents partagés : " + sharedResult.error.message);
    const sharedMemberships = new Map((sharedResult.data ?? []).map((row) => [row.item_id, row.permission === "viewer" ? "viewer" as const : "editor" as const]));
    const sharedIds = [...sharedMemberships.keys()];
    let sharedItems: typeof ownedResult.data = [];
    if (sharedIds.length) {
      const result = await db.from("workspace_items")
        .select("id,name,item_type,parent_id,content,storage_path,mime_type,size_bytes,created_at,updated_at")
        .in("id", sharedIds).order("updated_at", { ascending: false }).limit(500);
      if (result.error) throw new Error("Impossible de charger les documents partagés : " + result.error.message);
      sharedItems = result.data ?? [];
    }
    const ownedItems = ownedResult.data ?? [];
    return [...ownedItems.map((item) => ({ ...item, access: "owner" as const })), ...(sharedItems ?? []).map((item) => ({ ...item, access: sharedMemberships.get(item.id) ?? "viewer" as const }))]
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
      .slice(0, 500);
  });

export const workspaceGet = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const access = await getWorkspaceAccess(db, data.id, session.email);
    return { ...access.item, access: access.permission };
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
    expected_updated_at: z.string().datetime().optional(),
  }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const access = await getWorkspaceAccess(db, data.id, session.email);
    if (access.permission === "viewer") throw new Error("Vous disposez d'un accès en lecture seule.");
    const { data: item, error } = await db.rpc("workspace_save_if_current", {
      p_item_id: data.id,
      p_owner_email: access.ownerEmail,
      p_editor_email: session.email.toLowerCase(),
      p_expected_updated_at: data.expected_updated_at ?? null,
      p_name: data.name || String(access.item.name),
      p_content: data.content,
    });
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
    const access = await getWorkspaceAccess(db, data.id, session.email);
    if (access.item.item_type !== "file" || !access.item["storage_path"]) throw new Error("Fichier introuvable ou accès refusé.");
    const { data: signed, error } = await db.storage.from("lt-drive").createSignedUrl(String(access.item["storage_path"]), 90);
    if (error || !signed?.signedUrl) throw new Error("Impossible de préparer le téléchargement : " + (error?.message || "erreur inconnue"));
    return { url: signed.signedUrl, name: String(access.item.name), mime_type: typeof access.item["mime_type"] === "string" ? access.item["mime_type"] : null };
  });


export const workspaceVersionList = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ item_id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const access = await getWorkspaceAccess(db, data.item_id, session.email);
    const { data: versions, error } = await db.from("workspace_versions")
      .select("id,item_id,editor_email,name,created_at")
      .eq("item_id", data.item_id).eq("owner_email", access.ownerEmail)
      .order("created_at", { ascending: false }).limit(30);
    if (error) throw new Error("Impossible de charger l'historique : " + error.message);
    return versions ?? [];
  });

export const workspaceVersionRestore = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ version_id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const { data: version, error: versionError } = await db.from("workspace_versions")
      .select("id,item_id,owner_email,name,content").eq("id", data.version_id).single();
    if (versionError || !version) throw new Error("Version introuvable ou accès refusé.");
    const access = await getWorkspaceAccess(db, version.item_id, session.email);
    if (access.permission === "viewer" || access.ownerEmail !== String(version.owner_email).toLowerCase()) {
      throw new Error("Vous ne disposez pas des droits nécessaires pour restaurer cette version.");
    }
    const current = access.item;
    const { error: snapshotError } = await db.from("workspace_versions").insert({
      item_id: current.id, owner_email: access.ownerEmail, editor_email: session.email.toLowerCase(),
      name: String(current.name), content: current.content ?? {},
    });
    if (snapshotError) throw new Error("Impossible de sauvegarder l'état actuel avant restauration.");
    const { data: restored, error } = await db.from("workspace_items").update({
      name: version.name, content: version.content, updated_at: new Date().toISOString(),
    }).eq("id", current.id).eq("owner_email", access.ownerEmail)
      .select("id,name,item_type,parent_id,content,updated_at").single();
    if (error || !restored) throw new Error("Restauration impossible : " + (error?.message || "erreur inconnue"));
    return restored;
  });

export const workspaceCommentList = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ item_id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const access = await getWorkspaceAccess(db, data.item_id, session.email);
    const { data: comments, error } = await db.from("workspace_comments")
      .select("id,item_id,author_email,body,created_at,resolved_at")
      .eq("item_id", data.item_id).eq("owner_email", access.ownerEmail)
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
    const access = await getWorkspaceAccess(db, data.item_id, session.email);
    const { data: comment, error } = await db.from("workspace_comments").insert({
      item_id: data.item_id, owner_email: access.ownerEmail,
      author_email: session.email.toLowerCase(), body: data.body,
    }).select("id,item_id,author_email,body,created_at,resolved_at").single();
    if (error || !comment) throw new Error("Impossible d'ajouter le commentaire : " + (error?.message || "erreur inconnue"));
    return comment;
  });


export const workspaceMemberList = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ item_id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const access = await getWorkspaceAccess(db, data.item_id, session.email);
    if (access.permission !== "owner") throw new Error("Seul le propriétaire peut gérer les accès.");
    const { data: members, error } = await db.from("workspace_members")
      .select("id,item_id,member_email,permission,invited_by,created_at")
      .eq("item_id", data.item_id).eq("owner_email", access.ownerEmail)
      .order("created_at", { ascending: true });
    if (error) throw new Error("Impossible de charger les accès : " + error.message);
    return members ?? [];
  });

export const workspaceMemberInvite = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({
    item_id: z.string().uuid(),
    member_email: z.string().trim().email().max(254),
    permission: z.enum(["viewer", "editor"]).default("editor"),
  }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const access = await getWorkspaceAccess(db, data.item_id, session.email);
    if (access.permission !== "owner") throw new Error("Seul le propriétaire peut inviter des collaborateurs.");
    const memberEmail = data.member_email.toLowerCase();
    if (!memberEmail.endsWith("@ltgroup-ci.com")) throw new Error("Seules les adresses professionnelles @ltgroup-ci.com peuvent être invitées.");
    if (memberEmail === access.ownerEmail) throw new Error("Le propriétaire possède déjà l'accès complet.");
    const { data: member, error } = await db.from("workspace_members").upsert({
      item_id: data.item_id, owner_email: access.ownerEmail, member_email: memberEmail,
      permission: data.permission, invited_by: session.email.toLowerCase(),
    }, { onConflict: "item_id,member_email" })
      .select("id,item_id,member_email,permission,invited_by,created_at").single();
    if (error || !member) throw new Error("Impossible d'enregistrer le partage : " + (error?.message || "erreur inconnue"));
    return member;
  });

export const workspaceMemberRevoke = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ item_id: z.string().uuid(), member_id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const access = await getWorkspaceAccess(db, data.item_id, session.email);
    if (access.permission !== "owner") throw new Error("Seul le propriétaire peut retirer un accès.");
    const { error } = await db.from("workspace_members").delete()
      .eq("id", data.member_id).eq("item_id", data.item_id).eq("owner_email", access.ownerEmail);
    if (error) throw new Error("Impossible de retirer cet accès : " + error.message);
    return { ok: true as const };
  });


export const workspacePresenceHeartbeat = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({
    item_id: z.string().uuid(),
    is_editing: z.boolean().default(false),
  }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const access = await getWorkspaceAccess(db, data.item_id, session.email);
    const email = session.email.toLowerCase();
    const { error } = await db.from("workspace_presence").upsert({
      item_id: data.item_id, owner_email: access.ownerEmail, user_email: email,
      is_editing: data.is_editing, last_seen: new Date().toISOString(),
    }, { onConflict: "item_id,user_email" });
    if (error) throw new Error("Impossible de synchroniser la présence : " + error.message);
    await db.from("workspace_presence").delete()
      .eq("item_id", data.item_id)
      .lt("last_seen", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
    return { ok: true as const };
  });

export const workspacePresenceList = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ item_id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const session = openWorkspaceSession(data.token);
    const db = workspaceDb(data.token);
    const access = await getWorkspaceAccess(db, data.item_id, session.email);
    const { data: presence, error } = await db.from("workspace_presence")
      .select("user_email,is_editing,last_seen")
      .eq("item_id", data.item_id).eq("owner_email", access.ownerEmail)
      .gt("last_seen", new Date(Date.now() - 45_000).toISOString())
      .order("last_seen", { ascending: false });
    if (error) throw new Error("Impossible de charger les collaborateurs actifs : " + error.message);
    return presence ?? [];
  });
