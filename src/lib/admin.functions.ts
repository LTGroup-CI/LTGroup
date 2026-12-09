import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { invokeLtgroupMail } from "@/lib/edge-mail";

const replySchema = z.object({
  messageId: z.string().uuid(),
  reply: z.string().trim().min(2).max(5000),
  accessToken: z.string().min(20),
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

    const { error } = await supabase
      .from("messages")
      .update({
        admin_reply: data.reply,
        replied_at: new Date().toISOString(),
        status: "traite",
      })
      .eq("id", data.messageId);
    if (error) throw new Error(error.message);

    try {
      await invokeLtgroupMail(
        "admin_reply",
        {
          email: msg.email,
          full_name: msg.full_name,
          subject: msg.subject ?? "LIGHT TERRA GROUP",
          reply: data.reply,
        },
        data.accessToken,
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Erreur inconnue.";
      throw new Error(`Réponse enregistrée, mais e-mail non envoyé : ${detail}`);
    }

    return { ok: true as const, emailed: true as const, message: "Réponse envoyée par e-mail." };
  });
