import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { ImapFlow } from "imapflow";
import nodemailer from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import { simpleParser } from "mailparser";
import { createClient } from "@supabase/supabase-js";
import { ltmailSessionKey } from "./ltmail-session.server";

const IMAP_HOST = process.env["LTMAIL_IMAP_HOST"] || "mail.ltgroup-ci.com";
const SMTP_HOST = process.env["LTMAIL_SMTP_HOST"] || "mail.ltgroup-ci.com";
const FALLBACK_HOST = "diablo.hostns.io";
const IMAP_PORT = 993;
const SMTP_PORT = 465;
const SESSION_TTL = 100 * 365 * 24 * 60 * 60 * 1000;

type Session = { email: string; password: string; exp: number };
type FolderInfo = { path: string; name: string; specialUse?: string };

function sessionKey() {
  return ltmailSessionKey();
}

function sealSession(session: Session) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sessionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(session), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

function openSession(token: string): Session {
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length < 30) throw new Error("Session invalide");
    const decipher = createDecipheriv("aes-256-gcm", sessionKey(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const clear = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
    const session = JSON.parse(clear) as Session;
    if (!session.email || !session.password || !Number.isFinite(session.exp) || session.exp <= Date.now()) throw new Error("Session invalide");
    return session;
  } catch {
    throw new Error("Session expirée. Veuillez vous reconnecter.");
  }
}

function makeImap(session: Session, host: string) {
  return new ImapFlow({
    host,
    port: IMAP_PORT,
    secure: true,
    auth: { user: session.email, pass: session.password },
    logger: false,
    socketTimeout: 30_000,
    tls: { servername: host, rejectUnauthorized: true },
  });
}

function isAuthFailure(error: unknown) {
  const e = error as { authenticationFailed?: boolean; responseText?: string; serverResponseCode?: string; message?: string; responseCode?: number } | null;
  if (!e) return false;
  if (e.authenticationFailed || e.serverResponseCode === "AUTHENTICATIONFAILED" || e.responseCode === 535) return true;
  return /authentication failed|invalid credentials|login incorrect|password incorrect|authenticationfailure/i.test((e.message || "") + " " + (e.responseText || ""));
}

async function connectImap(session: Session) {
  let lastError: unknown;
  for (const host of [...new Set([IMAP_HOST, FALLBACK_HOST])]) {
    const client = makeImap(session, host);
    // Sans écouteur, une coupure réseau tardive ferait planter le serveur.
    client.on("error", () => undefined);
    try {
      await client.connect();
      return client;
    } catch (error) {
      lastError = error;
      try { await client.logout(); } catch { /* socket may not have opened */ }
      // Un refus d'identifiants est définitif : ne pas réessayer sur un autre hôte (évite le blocage anti-intrusion).
      if (isAuthFailure(error)) throw new Error("Adresse e-mail ou mot de passe incorrect.");
    }
  }
  const failure = lastError as { code?: string; responseText?: string; message?: string } | null;
  const code = failure?.code || "UNKNOWN";
  console.error("LT Mail IMAP connection failed:", { code, message: failure?.message, responseText: failure?.responseText });
  if (/ENOTFOUND|EAI_AGAIN/.test(code)) throw new Error("Serveur IMAP introuvable (DNS). Vérifiez le nom du serveur mail.");
  if (/CERT|TLS|SSL/.test(code) || /certificate|hostname.*match|self.signed/i.test(failure?.message || "")) throw new Error("Sécurisation TLS du serveur IMAP invalide. Vérifiez le certificat et le nom d'hôte.");
  if (/ECONNREFUSED/.test(code)) throw new Error("Connexion IMAP refusée par le serveur. Vérifiez le port 993 et le service de messagerie.");
  if (/ETIMEDOUT|ESOCKET|ECONNRESET|EHOSTUNREACH/.test(code)) throw new Error("Le serveur IMAP est injoignable ou ne répond pas sur le port 993. Vérifiez le réseau et le service de messagerie.");
  throw new Error("Connexion IMAP impossible (" + code + "). Vérifiez la configuration du serveur de messagerie.");
}

async function connectSmtp(session: Session) {
  let lastError: unknown;
  for (const host of [...new Set([SMTP_HOST, FALLBACK_HOST])]) {
    for (const endpoint of [{ port: SMTP_PORT, secure: true }, { port: 587, secure: false }]) {
      const transport = nodemailer.createTransport({
        host, port: endpoint.port, secure: endpoint.secure, requireTLS: !endpoint.secure,
        auth: { user: session.email, pass: session.password },
        connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 30_000,
        tls: { servername: host, rejectUnauthorized: true },
      });
      try {
        await transport.verify();
        return transport;
      } catch (error) {
        lastError = error;
        transport.close();
        if (isAuthFailure(error)) throw new Error("Authentification SMTP refusée pour cette boîte.");
      }
    }
  }
  const failure = lastError as { code?: string; response?: string; message?: string } | null;
  const code = failure?.code || "UNKNOWN";
  console.error("LT Mail SMTP connection failed:", { code, message: failure?.message, response: failure?.response });
  if (/ENOTFOUND|EAI_AGAIN/.test(code)) throw new Error("Serveur SMTP introuvable (DNS). Vérifiez le nom du serveur d'envoi.");
  if (/CERT|TLS|SSL/.test(code) || /certificate|hostname.*match|self.signed/i.test(failure?.message || "")) throw new Error("Sécurisation TLS du serveur SMTP invalide. Vérifiez le certificat et le nom d'hôte.");
  if (/ECONNREFUSED/.test(code)) throw new Error("Connexion SMTP refusée. Vérifiez les ports 465/587 et le service d'envoi.");
  if (/ETIMEDOUT|ESOCKET|ECONNRESET|EHOSTUNREACH/.test(code)) throw new Error("Le serveur SMTP est injoignable ou ne répond pas sur les ports 465/587.");
  throw new Error("Connexion SMTP impossible (" + code + "). Vérifiez la configuration du serveur d'envoi.");
}

async function listFolders(client: ImapFlow): Promise<FolderInfo[]> {
  const folders = await client.list();
  return folders.map((folder) => ({
    path: folder.path,
    name: folder.name,
    ...(folder.specialUse ? { specialUse: folder.specialUse } : {}),
  }));
}

function folderFor(label: string, folders: FolderInfo[]) {
  const byUse: Record<string, string[]> = {
    "Boîte de réception": ["\\Inbox"],
    "Messages envoyés": ["\\Sent"],
    "Brouillons": ["\\Drafts"],
    "Corbeille": ["\\Trash"],
    "Archives": ["\\Archive"],
  };
  const special = folders.find((folder) => byUse[label]?.includes(folder.specialUse || ""));
  if (special) return special.path;
  const exactPath = folders.find((folder) => folder.path === label);
  if (exactPath) return exactPath.path;
  const normalized = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const aliases: Record<string, string[]> = {
    "Boîte de réception": ["inbox"],
    "Messages envoyés": ["sent", "sentitems", "sentmessages", "envoyes", "elementsenvoyes", "messagessenvoyes"],
    "Brouillons": ["drafts", "draft", "brouillons"],
    "Corbeille": ["trash", "deleted", "deleteditems", "corbeille", "bin"],
    "Archives": ["archive", "archives"],
  };
  const names = aliases[label] || [];
  const exact = folders.find((folder) => names.includes(normalized(folder.name)) || names.includes(normalized(folder.path.split(/[./]/).pop() || "")));
  if (exact) return exact.path;
  if (label === "Boîte de réception") return folders.find((folder) => normalized(folder.path) === "inbox")?.path || "INBOX";
  const candidates = folders.filter((folder) => {
    const candidate = normalized(folder.name + " " + folder.path);
    return label === "Messages envoyés" ? /sent|envoye/.test(candidate)
      : label === "Brouillons" ? /draft|brouillon/.test(candidate)
      : label === "Corbeille" ? /trash|deleted|corbeille|bin/.test(candidate)
      : label === "Archives" ? /archive/.test(candidate) : false;
  });
  return candidates.length === 1 ? (candidates[0]?.path || "") : "";
}

function safeAddress(address?: { name?: string; address?: string } | null) {
  return { name: address?.name || address?.address || "Inconnu", email: address?.address || "" };
}

async function readMessages(session: Session, folderLabel: string) {
  const client = await connectImap(session);
  try {
    const folders = await listFolders(client);
    const path = folderFor(folderLabel, folders);
    if (!path) return { messages: [], folders };
    await client.mailboxOpen(path);
    const uids = await client.search({ all: true }, { uid: true });
    const recent = (uids || []).slice(-50).reverse();
    const fetched = recent.length
      ? await client.fetchAll(recent, { envelope: true, flags: true, internalDate: true, source: true }, { uid: true })
      : [];
    const messages = await Promise.all(fetched.map(async (item) => {
      const parsed = item.source ? await simpleParser(item.source) : null;
      const from = safeAddress(item.envelope?.from?.[0] ?? null);
      const to = item.envelope?.to?.map((x) => safeAddress(x)) ?? [];
      const cc = item.envelope?.cc?.map((x) => safeAddress(x)) ?? [];
      const bcc = item.envelope?.bcc?.map((x) => safeAddress(x)) ?? [];
      const replyTo = parsed?.replyTo?.value?.map((address) => safeAddress(address)) ?? [];
      let attachmentBudget = 0;
      const attachments = (parsed?.attachments || []).slice(0, 10).map((a) => {
        let content = "";
        if (a.size <= 1024 * 1024 && attachmentBudget + a.size <= 2 * 1024 * 1024) {
          content = a.content.toString("base64");
          attachmentBudget += a.size;
        }
        return { filename: a.filename || "piece-jointe", contentType: a.contentType, size: a.size, content };
      });
      const html = typeof parsed?.html === "string" ? parsed.html : "";
      const parsedText = parsed?.text || "";
      const text = parsedText && !/<\/?[a-z][\s\S]*>/i.test(parsedText) ? parsedText : htmlToPlainText(html);
      return {
        id: Number(item.uid),
        folder: folderLabel,
        from: from.name,
        email: from.email,
        to,
        cc,
        bcc,
        replyTo,
        subject: parsed?.subject || item.envelope?.subject || "(Sans objet)",
        preview: (text || "").replace(/\s+/g, " ").slice(0, 220),
        text,
        html,
        date: new Date(parsed?.date || item.internalDate || Date.now()).toISOString(),
        unread: !item.flags?.has("\\Seen"),
        starred: item.flags?.has("\\Flagged") || false,
        messageId: parsed?.messageId || "",
        references: Array.isArray(parsed?.references) ? parsed.references.join(" ") : (parsed?.references || ""),
        attachments,
      };
    }));
    return { messages, folders };
  } finally {
    await client.logout().catch(() => undefined);
  }
}

const loginSchema = z.object({
  email: z.string().trim().email().max(255).refine((value) => value.toLowerCase().endsWith("@ltgroup-ci.com"), "Adresse e-mail professionnelle invalide."),
  password: z.string().min(1).max(512),
});
const tokenSchema = z.object({ token: z.string().min(30).max(4096) });

export const mailLogin = createServerFn({ method: "POST" })
  .validator((data: unknown) => loginSchema.parse(data))
  .handler(async ({ data }) => {
    const session = { email: data.email.toLowerCase(), password: data.password, exp: Date.now() + SESSION_TTL };
    const client = await connectImap(session);
    try {
      await client.mailboxOpen("INBOX");
      const folders = await listFolders(client);
      // Réception et envoi sont vérifiés séparément : une panne SMTP ne bloque
      // pas l'accès aux messages entrants, mais l'utilisateur est averti dès la connexion.
      let smtpOk = true;
      let smtpMessage = "";
      try {
        const transport = await connectSmtp(session);
        transport.close();
      } catch (error) {
        smtpOk = false;
        smtpMessage = error instanceof Error ? error.message : "Serveur d'envoi indisponible.";
      }
      return { ok: true as const, token: sealSession(session), email: session.email, folders, smtpOk, smtpMessage };
    } finally {
      await client.logout().catch(() => undefined);
    }
  });

export const mailList = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ folder: z.string().max(120) }).parse(data))
  .handler(async ({ data }) => {
    const session = openSession(data.token);
    if (data.folder !== "Favoris") return readMessages(session, data.folder);
    const favoriteFolders = ["Boîte de réception", "Messages envoyés", "Brouillons", "Archives"];
    const messages: Awaited<ReturnType<typeof readMessages>>["messages"] = [];
    let folders: FolderInfo[] = [];
    for (const label of favoriteFolders) {
      const result = await readMessages(session, label);
      folders = result.folders;
      messages.push(...result.messages.filter((message) => message.starred));
    }
    return { messages, folders };
  });

export const mailSetFlags = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ folder: z.string().max(120).default("Boîte de réception"), uid: z.number().int().positive(), action: z.enum(["read", "unread", "star", "unstar"]) }).parse(data))
  .handler(async ({ data }) => {
    const session = openSession(data.token);
    const client = await connectImap(session);
    try {
      const folders = await listFolders(client);
      const path = folderFor(data.folder, folders) || "INBOX";
      await client.mailboxOpen(path);
      const flag = data.action === "star" || data.action === "unstar" ? "\\Flagged" : "\\Seen";
      if (data.action === "unread" || data.action === "unstar") await client.messageFlagsRemove(data.uid, [flag], { uid: true });
      else await client.messageFlagsAdd(data.uid, [flag], { uid: true });
      return { ok: true as const };
    } finally { await client.logout().catch(() => undefined); }
  });

export const mailMove = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ folder: z.string().max(120).default("Boîte de réception"), uid: z.number().int().positive(), destination: z.string().max(120) }).parse(data))
  .handler(async ({ data }) => {
    const session = openSession(data.token);
    const client = await connectImap(session);
    try {
      const folders = await listFolders(client);
      const destination = folderFor(data.destination, folders);
      if (!destination) throw new Error("Le dossier demandé n'existe pas sur le serveur.");
      const source = folderFor(data.folder, folders) || "INBOX";
      await client.mailboxOpen(source);
      await client.messageMove(data.uid, destination, { uid: true });
      return { ok: true as const };
    } finally { await client.logout().catch(() => undefined); }
  });

const sendSchema = tokenSchema.extend({
  to: z.string().trim().min(3).max(2000),
  cc: z.string().max(2000).optional(),
  bcc: z.string().max(2000).optional(),
  subject: z.string().max(998),
  inReplyTo: z.string().max(998).optional(),
  references: z.string().max(8000).optional(),
  body: z.string().max(2_000_000),
  signature: z.string().max(10000).optional(),
  senderName: z.string().trim().max(160).optional(),
  signaturePhoto: z.string().max(2 * 1024 * 1024).optional(),
  attachments: z.array(z.object({
    filename: z.string().max(255),
    contentType: z.string().max(150),
    content: z.string().max(5 * 1024 * 1024),
  })).max(10).optional().refine((files) => (files || []).reduce((sum, file) => sum + file.content.length, 0) <= 4 * 1024 * 1024, "Les pièces jointes ne doivent pas dépasser 3 Mo au total."),
});
function htmlToPlainText(value: string) {
  return value
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|tr|table|blockquote)>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_match, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_match, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .split("\n").map((line) => line.replace(/[ \t]+/g, " ").trim()).filter(Boolean).join("\n").trim();
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char);
}

export const mailSend = createServerFn({ method: "POST" })
  .validator((data: unknown) => sendSchema.parse(data))
  .handler(async ({ data }) => {
    const session = openSession(data.token);
    const transport = await connectSmtp(session);
    const splitRecipients = (value?: string) => (value || "").split(/[;,]+/).map((x) => x.trim()).filter(Boolean);
    const recipients = splitRecipients(data.to);
    const cc = splitRecipients(data.cc);
    const bcc = splitRecipients(data.bcc);
    try {
      const richHtml = /<\/?[a-z][\s\S]*>/i.test(data.body);
      const safeBody = richHtml
        ? data.body.replace(/<(?!\/?(?:b|strong|i|em|u|s|strike|p|div|br|ul|ol|li|span|h[1-6]|blockquote|a|hr|table|thead|tbody|tfoot|tr|th|td)\b)[^>]*>/gi, "").replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/javascript:/gi, "")
        : escapeHtml(data.body).replace(/\n/g, "<br>");
      const bodyHtml = `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.45;color:#24352b">${safeBody}</div>`;
      const photoMatch = data.signaturePhoto?.match(/^data:image[/](png|jpeg|jpg|gif|webp);base64,([A-Za-z0-9+/=]+)$/);
      const signatureLines = (data.signature || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
      const signatureName = signatureLines[0] || "";
      const signatureRole = signatureLines[1] || "";
      const signatureDetails = signatureLines.slice(2);
      const emphasizeCompanyName = (value: string) => value.replace(/LIGHT\s+TERRA\s+GROUP\s+SARL?/gi, (match) => "<strong style=\"font-weight:700;color:#203d2b\">" + escapeHtml(match) + "</strong>");
      if (!photoMatch && data.signature?.trim()) throw new Error("Ajoutez votre photo de profil avant d'utiliser la signature.");
      const logoBuffer = await readFile(process.cwd() + "/public/favicon.png");
      const logoHtml = "<img src=\"cid:ltgroup-signature-logo\" alt=\"LIGHT TERRA GROUP SARL\" width=\"112\" style=\"display:block;width:112px;max-width:112px;height:auto;object-fit:contain\" />";
      const photoHtml = photoMatch ? "<img src=\"cid:ltmail-signature-photo\" alt=\"Photo de profil\" width=\"88\" height=\"88\" style=\"display:block;width:88px;height:88px;object-fit:cover;border-radius:12px;border:1px solid #e3eae4\" />" : "";
      const signatureHtml = data.signature?.trim() || photoMatch
        ? "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"margin-top:22px;border-collapse:collapse;font-family:Arial,sans-serif;color:#34483a\"><tr><td style=\"padding:0 14px 0 0;vertical-align:top\">" + photoHtml + "</td><td style=\"padding:0 18px 0 0;vertical-align:top\"><div style=\"font-size:15px;font-weight:700;line-height:1.35;color:#203d2b\">" + escapeHtml(signatureName) + "</div>" + (signatureRole ? "<div style=\"margin-top:3px;font-size:12px;font-weight:600;color:#64806a\">" + escapeHtml(signatureRole) + "</div>" : "") + "<div style=\"margin-top:8px;font-size:12px;line-height:1.55;color:#526257\">" + signatureDetails.map((line) => "<div style=\"margin:1px 0\">" + emphasizeCompanyName(line) + "</div>").join("") + "</div></td><td style=\"padding:0;vertical-align:middle\">" + logoHtml + "</td></tr></table>"
        : "";
      const attachments = (data.attachments || []).map((file) => ({
        filename: file.filename,
        content: Buffer.from(file.content, "base64"),
        contentType: file.contentType,
      }));
      if (photoMatch) attachments.push({ content: Buffer.from(photoMatch[2] || "", "base64"), contentType: "image/" + photoMatch[1], contentDisposition: "inline", cid: "ltmail-signature-photo" } as unknown as (typeof attachments)[number]);
      attachments.push({ content: logoBuffer, contentType: "image/png", contentDisposition: "inline", cid: "ltgroup-signature-logo" } as unknown as (typeof attachments)[number]);
      const options = {
        from: { name: (data.senderName?.trim() ? data.senderName.trim() + " (LIGHT TERRA GROUP SARL)" : "LIGHT TERRA GROUP SARL"), address: session.email },
        to: recipients,
        ...(cc.length ? { cc } : {}),
        ...(bcc.length ? { bcc } : {}),
        subject: data.subject || "(Sans objet)",
        ...(data.inReplyTo ? { inReplyTo: data.inReplyTo } : {}),
        ...(data.references ? { references: data.references } : {}),
        text: htmlToPlainText(data.body) + (data.signature ? "\n\n" + data.signature : ""),
        html: bodyHtml + signatureHtml,
        attachments,
      };
      const composer = new MailComposer(options).compile();
      const raw = await composer.build();
      const envelopeRecipients = [...new Set([...recipients, ...cc, ...bcc])];
      const info = await transport.sendMail({ raw, envelope: { from: session.email, to: envelopeRecipients } });
      let saved = false;
      const client = await connectImap(session);
      try {
        const folders = await listFolders(client);
        let sentPath = folderFor("Messages envoyés", folders);
        if (!sentPath) {
          sentPath = "Sent";
          await client.mailboxCreate(sentPath).catch(() => undefined);
        }
        await client.append(sentPath, raw, ["\\Seen"]);
        saved = true;
      } catch (error) {
        console.error("LT Mail: SMTP sent but IMAP sent-copy failed", error);
      } finally { await client.logout().catch(() => undefined); }
      return { ok: true as const, messageId: info.messageId, saved, message: saved ? "E-mail envoyé et enregistré dans Messages envoyés." : "E-mail envoyé. L'enregistrement dans Messages envoyés n'a pas abouti." };
    } finally { transport.close(); }
  });

const draftSchema = tokenSchema.extend({
  to: z.string().max(2000).optional(),
  cc: z.string().max(2000).optional(),
  bcc: z.string().max(2000).optional(),
  subject: z.string().max(998).optional(),
  body: z.string().max(100000),
  signature: z.string().max(10000).optional(),
  replaceUid: z.number().int().positive().optional(),
});

export const mailSaveDraft = createServerFn({ method: "POST" })
  .validator((data: unknown) => draftSchema.parse(data))
  .handler(async ({ data }) => {
    const session = openSession(data.token);
    const client = await connectImap(session);
    try {
      const folders = await listFolders(client);
      let draftPath = folderFor("Brouillons", folders);
      if (!draftPath) {
        draftPath = "Drafts";
        await client.mailboxCreate(draftPath).catch(() => undefined);
      }
      const splitRecipients = (value?: string) => (value || "").split(/[;,]+/).map((item) => item.trim()).filter(Boolean);
      const richHtml = /<\/?[a-z][\s\S]*>/i.test(data.body);
      const safeBody = richHtml
        ? data.body.replace(/<(?!\/?(?:b|strong|i|em|u|s|strike|p|div|br|ul|ol|li|span|h[1-6]|blockquote|a|hr|table|thead|tbody|tfoot|tr|th|td)\b)[^>]*>/gi, "").replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/javascript:/gi, "")
        : escapeHtml(data.body).replace(/\n/g, "<br>");
      const html = "<div style='font-family:Arial,sans-serif;font-size:14px;line-height:1.45;color:#24352b'>" + safeBody + "</div>" +
        (data.signature?.trim() ? "<div style='margin-top:22px;padding-top:14px;border-top:1px solid #e4e9e4;font-family:Arial,sans-serif;font-size:12px;line-height:1.7;color:#42564a;white-space:pre-wrap'>" + escapeHtml(data.signature) + "</div>" : "");
      const composer = new MailComposer({
        from: { name: "LIGHT TERRA GROUP SARL", address: session.email },
        to: splitRecipients(data.to),
        cc: splitRecipients(data.cc),
        bcc: splitRecipients(data.bcc),
        subject: data.subject || "(Sans objet)",
        text: htmlToPlainText(data.body) + (data.signature ? "\n\n" + data.signature : ""),
        html,
      }).compile();
      const raw = await composer.build();
      const appended = await client.append(draftPath, raw, ["\\Draft", "\\Seen"]);
      if (data.replaceUid) {
        await client.mailboxOpen(draftPath);
        await client.messageDelete(data.replaceUid, { uid: true }).catch(() => undefined);
      }
      return { ok: true as const, uid: appended && appended.uid ? Number(appended.uid) : undefined, message: "Brouillon enregistré automatiquement." };
    } finally { await client.logout().catch(() => undefined); }
  });

export const mailDeleteDraft = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ uid: z.number().int().positive() }).parse(data))
  .handler(async ({ data }) => {
    const session = openSession(data.token);
    const client = await connectImap(session);
    try {
      const folders = await listFolders(client);
      const draftPath = folderFor("Brouillons", folders);
      if (!draftPath) return { ok: false as const };
      await client.mailboxOpen(draftPath);
      await client.messageDelete(data.uid, { uid: true });
      return { ok: true as const };
    } finally { await client.logout().catch(() => undefined); }
  });

export const mailLogout = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.parse(data))
  .handler(async () => ({ ok: true as const }));

export const mailContacts = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.parse(data))
  .handler(async ({ data }) => {
    const session = openSession(data.token);
    const client = await connectImap(session);
    try {
      const folders = await listFolders(client);
      const contacts = new Map<string, { name: string; email: string; lastSeen: number; avatarUrl?: string }>();
      for (const folder of folders) {
        try {
          await client.mailboxOpen(folder.path);
          const uids = await client.search({ all: true }, { uid: true });
          if (!uids || !uids.length) continue;
          // Scan all historical envelope headers; no message body or attachment is copied.
          const fetched = await client.fetchAll(uids, { envelope: true, internalDate: true }, { uid: true });
          for (const item of fetched) {
            const addresses = [
              ...(item.envelope?.from || []),
              ...(item.envelope?.to || []),
              ...(item.envelope?.cc || []),
              ...(item.envelope?.bcc || []),
            ];
            const lastSeen = (item.internalDate ? new Date(item.internalDate).getTime() : 0);
            for (const address of addresses) {
              const email = (address.address || "").trim().toLowerCase();
              if (!email || !email.includes("@") || email === session.email) continue;
              const name = (address.name || "").trim() || email;
              const current = contacts.get(email);
              if (!current || lastSeen >= current.lastSeen) contacts.set(email, { name, email, lastSeen, avatarUrl: "https://www.gravatar.com/avatar/" + createHash("md5").update(email).digest("hex") + "?d=identicon&s=96" });
            }
          }
        } catch {
          // A folder may be read-only, unavailable, or have a provider-specific structure.
        }
      }
      return { contacts: [...contacts.values()].sort((a, b) => a.name.localeCompare(b.name, "fr")) };
    } finally { await client.logout().catch(() => undefined); }
  });


const agendaItemSchema = z.object({
  token: z.string().min(30).max(4096),
  title: z.string().trim().min(1).max(180),
  item_type: z.enum(["meeting", "event", "task"]),
  description: z.string().max(5000).optional(),
  starts_at: z.string().datetime(),
  ends_at: z.string().datetime().nullable().optional(),
  location: z.string().max(300).optional(),
  meeting_url: z.string().url().max(2000).nullable().optional(),
  assigned_to: z.string().max(255).optional(),
  priority: z.enum(["low","normal","high","urgent"]).optional(),
  attendees: z.array(z.string().email().max(255)).max(100).optional(),
  all_day: z.boolean().optional(),
  reminder_minutes: z.number().int().min(0).max(10080).nullable().optional(),
});
const agendaTokenSchema = tokenSchema.extend({ from: z.string().datetime(), to: z.string().datetime() });
function getAgendaClient(token: string) {
  const session = openSession(token);
  if (!session.email.toLowerCase().endsWith("@ltgroup-ci.com")) throw new Error("Accès réservé aux comptes LT GROUP.");
  const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
  // Accepte la clé secrète moderne Supabase (sb_secret_...) ou l'ancienne service_role.
  const key = process.env["SUPABASE_SECRET_KEY"] || process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) {
    console.error("LT Agenda configuration missing:", { urlConfigured: Boolean(url), serverKeyConfigured: Boolean(key) });
    throw new Error("Connexion Agenda indisponible : configuration serveur Supabase incomplète.");
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
export const agendaList = createServerFn({ method: "POST" })
  .validator((data: unknown) => agendaTokenSchema.parse(data))
  .handler(async ({ data }) => {
    const db = getAgendaClient(data.token);
    const { data: items, error } = await db.from("team_agenda_items").select("*").gte("starts_at", data.from).lt("starts_at", data.to).order("starts_at");
    if (error) throw new Error("Impossible de charger l'agenda de l'équipe.");
    return items ?? [];
  });
export const agendaCreate = createServerFn({ method: "POST" })
  .validator((data: unknown) => agendaItemSchema.parse(data))
  .handler(async ({ data }) => {
    const session = openSession(data.token);
    const db = getAgendaClient(data.token);
    const { token: _token, ...item } = data;
    const attendeeList = (item.attendees || []).map((email) => email.trim().toLowerCase());
    let meetingCode: string | null = null;
    let meetingUrl = item.meeting_url || null;
    if (item.item_type === "meeting" && !meetingUrl) {
      meetingCode = "LTG-" + crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase();
      meetingUrl = "https://ltgroup-ci.com/reunion?room=" + meetingCode;
      const { data: createdRoom, error: roomError } = await db.from("meeting_rooms").insert({
        room_code: meetingCode,
        title: item.title,
        description: item.description || null,
        created_by_email: session.email,
        starts_at: item.starts_at,
        ends_at: item.ends_at || null,
        meeting_url: meetingUrl,
        status: "scheduled",
      }).select("id").single();
      if (roomError || !createdRoom) throw new Error("Impossible de préparer la salle de visioconférence.");
      const inviteEmails = attendeeList;
      if (inviteEmails.length) {
        const { error: participantError } = await db.from("meeting_participants").upsert(inviteEmails.map((email) => ({ room_id: createdRoom.id, email, invitation_status: "pending" })), { onConflict: "room_id,email" });
        if (participantError) throw new Error("La salle est créée, mais les participants n'ont pas pu être enregistrés.");
      }
    }
    const { data: created, error } = await db.from("team_agenda_items").insert({ ...item, meeting_url: meetingUrl }).select("*").single();
    if (error || !created) throw new Error("Impossible d'enregistrer cet élément dans l'agenda.");
    let invitationsSent = 0;
    let invitationError: string | null = null;
    const attendees = attendeeList;
    if (attendees.length) {
      let transport: Awaited<ReturnType<typeof connectSmtp>> | null = null;
      try {
        transport = await connectSmtp(session);
        const link = meetingUrl ? "\nLien de visioconférence : " + meetingUrl : "";
        const info = await transport.sendMail({
          from: { name: "LIGHT TERRA GROUP SARL", address: session.email },
          to: attendees,
          subject: (item.item_type === "meeting" ? "Invitation à une réunion — " : "Invitation — ") + item.title,
          text: "Bonjour,\n\nVous êtes invité(e) à : " + item.title + "\nDate : " + new Date(item.starts_at).toLocaleString("fr-FR") + link + "\n\nCordialement,\nLIGHT TERRA GROUP SARL",
        });
        invitationsSent = info.accepted?.length ?? attendees.length;
        if (meetingCode && invitationsSent > 0) {
          const { data: roomRow } = await db.from("meeting_rooms").select("id").eq("room_code", meetingCode).single();
          if (roomRow) await db.from("meeting_participants").update({ invitation_status: "sent", invited_at: new Date().toISOString() }).eq("room_id", roomRow.id).in("email", attendees);
        }
      } catch (error) {
        invitationError = error instanceof Error ? error.message : "Envoi des invitations impossible.";
      } finally { transport?.close(); }
    }
    return { ...created, invitations_sent: invitationsSent, invitation_error: invitationError };
  });
export const agendaDelete = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const db = getAgendaClient(data.token);
    const { error } = await db.from("team_agenda_items").delete().eq("id", data.id);
    if (error) throw new Error("Impossible de supprimer cet élément.");
    return { ok: true as const };
  });


const meetingRoomSchema = tokenSchema.extend({
  room_code: z.string().trim().min(6).max(40),
  title: z.string().trim().min(1).max(180).default("Réunion LT GROUP"),
  description: z.string().max(5000).optional(),
  starts_at: z.string().datetime().nullable().optional(),
  ends_at: z.string().datetime().nullable().optional(),
  meeting_url: z.string().url().max(2000),
});
export const meetingRoomCreate = createServerFn({ method: "POST" })
  .validator((data: unknown) => meetingRoomSchema.parse(data))
  .handler(async ({ data }) => {
    const session = openSession(data.token);
    if (!session.email.toLowerCase().endsWith("@ltgroup-ci.com")) throw new Error("Accès réservé aux comptes LT GROUP.");
    const db = getAgendaClient(data.token);
    const { token: _token, ...room } = data;
    const { data: saved, error } = await db.from("meeting_rooms").upsert({ ...room, created_by_email: session.email, status: "scheduled" }, { onConflict: "room_code" }).select("*").single();
    if (error || !saved) throw new Error("Impossible d'enregistrer la réunion.");
    return saved;
  });
export const meetingRoomList = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.parse(data))
  .handler(async ({ data }) => {
    const session = openSession(data.token);
    if (!session.email.toLowerCase().endsWith("@ltgroup-ci.com")) throw new Error("Accès réservé aux comptes LT GROUP.");
    const db = getAgendaClient(data.token);
    // Deux requêtes explicites évitent de dépendre du cache de relations PostgREST
    // pour l'embed meeting_participants, qui peut être obsolète après une migration.
    const { data: rooms, error: roomsError } = await db.from("meeting_rooms")
      .select("id,room_code,title,description,created_by_email,starts_at,ends_at,meeting_url,status,created_at,updated_at")
      .order("created_at", { ascending: false }).limit(100);
    if (roomsError) {
      console.error("LT Visio meeting_rooms list:", roomsError.code, roomsError.message, roomsError.details, roomsError.hint);
      throw new Error("Chargement des salles impossible (" + (roomsError.code || "DB") + ") : " + roomsError.message);
    }
    if (!rooms?.length) return [];
    const roomIds = rooms.map((room) => room.id);
    const { data: participants, error: participantsError } = await db.from("meeting_participants")
      .select("id,room_id,email,display_name,invitation_status,invited_at,joined_at")
      .in("room_id", roomIds);
    if (participantsError) {
      console.error("LT Visio meeting_participants list:", participantsError.code, participantsError.message, participantsError.details, participantsError.hint);
      throw new Error("Chargement des participants impossible (" + (participantsError.code || "DB") + ") : " + participantsError.message);
    }
    const byRoom = new Map<string, typeof participants>();
    for (const participant of participants || []) {
      const current = byRoom.get(participant.room_id) || [];
      current.push(participant);
      byRoom.set(participant.room_id, current);
    }
    return rooms.map((room) => ({ ...room, meeting_participants: byRoom.get(room.id) || [] }));
  });
export const meetingParticipantAdd = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ room_code: z.string().min(6).max(40), email: z.string().email().max(255), display_name: z.string().max(180).optional() }).parse(data))
  .handler(async ({ data }) => {
    const session = openSession(data.token);
    if (!session.email.toLowerCase().endsWith("@ltgroup-ci.com")) throw new Error("Accès réservé aux comptes LT GROUP.");
    const db = getAgendaClient(data.token);
    const { data: room, error: roomError } = await db.from("meeting_rooms").select("id").eq("room_code", data.room_code).single();
    if (roomError || !room) throw new Error("Réunion introuvable. Enregistrez d'abord la salle.");
    const { data: participant, error } = await db.from("meeting_participants").upsert({ room_id: room.id, email: data.email.toLowerCase(), display_name: data.display_name || null, invitation_status: "pending" }, { onConflict: "room_id,email" }).select("*").single();
    if (error || !participant) throw new Error("Impossible d'ajouter ce participant.");
    return participant;
  });
export const meetingParticipantStatus = createServerFn({ method: "POST" })
  .validator((data: unknown) => tokenSchema.extend({ room_code: z.string().min(6).max(40), email: z.string().email().max(255), status: z.enum(["sent","accepted","declined"]), joined_at: z.string().datetime().nullable().optional() }).parse(data))
  .handler(async ({ data }) => {
    const session = openSession(data.token);
    if (!session.email.toLowerCase().endsWith("@ltgroup-ci.com")) throw new Error("Accès réservé aux comptes LT GROUP.");
    const db = getAgendaClient(data.token);
    const { data: room } = await db.from("meeting_rooms").select("id").eq("room_code", data.room_code).single();
    if (!room) throw new Error("Réunion introuvable.");
    const { error } = await db.from("meeting_participants").update({ invitation_status: data.status, invited_at: data.status === "sent" ? new Date().toISOString() : undefined, joined_at: data.joined_at ?? undefined }).eq("room_id", room.id).eq("email", data.email.toLowerCase());
    if (error) throw new Error("Impossible de mettre à jour le participant.");
    return { ok: true as const };
  });
