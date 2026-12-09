import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const replySchema = z.object({
  messageId: z.string().uuid(),
  reply: z.string().trim().min(2).max(5000),
});

/** Répond à une demande : enregistre la réponse puis envoie l'e-mail au demandeur. */
export const replyToMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => replySchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!roles) throw new Error("Forbidden");

    const { data: msg, error: readError } = await supabase
      .from("messages")
      .select("id, full_name, email, subject, message")
      .eq("id", data.messageId)
      .maybeSingle();
    if (readError || !msg) throw new Error("Demande introuvable");

    try {
      const { data: mailResult, error: mailError } = await supabase.functions.invoke("ltgroup-mail", {
        body: {
          action: "admin_reply",
          email: msg.email,
          full_name: msg.full_name,
          subject: msg.subject ?? "LIGHT TERRA GROUP",
          reply: data.reply,
        },
      });
      if (mailError) {
        let detail = mailError.message || "Échec de l'envoi.";
        const response = (mailError as typeof mailError & { context?: Response }).context;
        if (response) {
          try {
            const body = await response.clone().json() as { message?: string };
            if (body?.message) detail = body.message;
          } catch {
            // Conserver le message de l'erreur si la réponse n'est pas du JSON.
          }
        }
        throw new Error(detail);
      }
      if (mailResult?.ok === false) {
        throw new Error(String(mailResult.message || "Le service e-mail a refusé la réponse."));
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Erreur inconnue.";
      throw new Error(`E-mail non envoyé : ${detail}`);
    }

    const { error } = await supabase
      .from("messages")
      .update({
        admin_reply: data.reply,
        replied_at: new Date().toISOString(),
        status: "traite",
      })
      .eq("id", data.messageId);
    if (error) throw new Error(error.message);

    return { ok: true as const, emailed: true as const, message: "Réponse envoyée par e-mail." };
  });
