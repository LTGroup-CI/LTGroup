import { createHash } from "node:crypto";

/**
 * Clé de chiffrement des sessions LT Mail (partagée par Mail, Agenda, Espace de travail, Drive et Visio).
 * Utilise LTMAIL_SESSION_SECRET quand il existe ; sinon une clé stable dérivée de la clé de service
 * Supabase, pour que la connexion fonctionne sur tout hébergement sans réglage supplémentaire.
 */
export function ltmailSessionKey(): Buffer {
  const secret = process.env["LTMAIL_SESSION_SECRET"];
  if (secret) return createHash("sha256").update(secret).digest();
  const fallback = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!fallback) throw new Error("Le service de messagerie n'est pas encore configuré.");
  return createHash("sha256").update("ltmail-session-v1:" + fallback).digest();
}
