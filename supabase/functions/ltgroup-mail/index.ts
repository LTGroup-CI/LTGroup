import { withSupabase } from "npm:@supabase/server";

const LOGO_URL =
  "https://ltgroup-ci.com/media/logo.jpg";
const SITE_URL = "https://ltgroup-ci.com";
function readResendApiKey() {
  const raw = Deno.env.get("RESEND_API_KEY") || "";
  // Tolerate accidental whitespace, surrounding quotes, or a copied Bearer prefix
  // without ever writing the credential itself to logs.
  const key = raw.trim().replace(/^Bearer\\s+/i, "").replace(/^["']|["']$/g, "").trim();
  if (!key) throw new Error("RESEND_API_KEY n'est pas configurée dans les secrets Supabase.");
  if (!key.startsWith("re_")) {
    console.error("Resend API key configuration format is unexpected", {
      configured: true,
      startsWithExpectedPrefix: false,
      containsWhitespace: /\\s/.test(key),
    });
  }
  return key;
}

const NOTIFY_LIST = [
  "contact@ltgroup-ci.com",
  "dev@ltgroup-ci.com",
  "francis.bouma@ltgroup-ci.com",
  "raissa.amon@ltgroup-ci.com",
  "lightterragroup@gmail.com",
  "francis.bouma2019@gmail.com",
  "amonraissa93@gmail.com",
];

type Payload = Record<string, unknown>;

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c]!)
  );
}

function emailLayout(body: string) {
  return `<div style="margin:0;background:#f5f7f5;padding:32px;font-family:Arial,sans-serif;color:#17211d">
    <div style="max-width:680px;margin:auto;background:#fff;border-radius:18px;overflow:hidden;border:1px solid #e4e9e6">
      <div style="padding:24px 30px;background:#0b1f18;text-align:center">
        <img src="${LOGO_URL}" alt="LIGHT TERRA GROUP" width="200" style="display:inline-block;width:200px;max-width:70%;height:auto;background:#fff;border-radius:12px;padding:8px">
      </div>
      ${body}
    </div>
  </div>`;
}

function unsubscribeBlock(id: string) {
  const link = `${SITE_URL}/desabonnement?id=${encodeURIComponent(id)}`;
  return `<div style="margin-top:28px;padding-top:18px;border-top:1px solid #e4e9e6;text-align:center;font-size:12px;color:#8a938e">
    Vous recevez cet e-mail car vous êtes abonné à la newsletter LIGHT TERRA GROUP.<br>
    <a href="${link}" style="color:#a47a28">Se désabonner</a>
  </div>`;
}

async function sendResend(input: {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  unsubscribeId?: string;
}) {
  const key = readResendApiKey();

  const from = Deno.env.get("RESEND_FROM_EMAIL") || "LT GROUP <assistance@ltgroup-ci.com>";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      from,
      to: Array.isArray(input.to) ? input.to : [input.to],
      subject: input.subject,
      html: input.unsubscribeId
        ? input.html.replace("</div></div>", `${unsubscribeBlock(input.unsubscribeId)}</div></div>`)
        : input.html,
      text: input.text,
      reply_to: input.replyTo,
      ...(input.unsubscribeId
        ? {
            headers: {
              "List-Unsubscribe": `<${SITE_URL}/desabonnement?id=${input.unsubscribeId}>`,
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            },
          }
        : {}),
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    if (response.status === 403 && detail.includes("domain is not verified")) {
      try {
        const senderAddress = from.match(/<([^>]+)>/)?.[1] || from;
        const senderDomain = senderAddress.split("@").pop()?.toLowerCase() || "";
        const domainsResponse = await fetch("https://api.resend.com/domains", {
          headers: { Authorization: `Bearer ${key}` },
        });
        const domainsPayload = await domainsResponse.json();
        const domains = Array.isArray(domainsPayload?.data) ? domainsPayload.data : [];
        const matching = domains.find((item: Record<string, unknown>) =>
          String(item.name || "").toLowerCase() === senderDomain
        );
        console.error("Resend domain verification diagnostics", {
          senderDomain,
          apiStatus: domainsResponse.status,
          matchingDomain: matching ? {
            id: matching.id,
            name: matching.name,
            status: matching.status,
            records: matching.records,
          } : null,
          domainsVisibleToThisApiKey: domains.map((item: Record<string, unknown>) => ({
            name: item.name,
            status: item.status,
          })),
        });
      } catch (diagnosticError) {
        console.error("Unable to retrieve Resend domain diagnostics", diagnosticError);
      }
    }
    throw new Error(`Resend ${response.status}: ${detail.slice(0, 800)}`);
  }

  const result = await response.json();
  console.info("Resend accepted email", {
    id: result?.id || null,
    to: input.to,
    subject: input.subject,
    from,
  });
  return result;
}


async function enforcePublicRateLimit(
  db: { rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }> },
  req: Request,
  action: string,
  email: string,
) {
  const ip = req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-real-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const keys = [
    `${action}:email:${email.toLowerCase()}`,
    ...(ip && ip !== "unknown" ? [`${action}:ip:${ip}`] : []),
  ];
  for (const rawKey of keys) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawKey));
    const key = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const { data, error } = await db.rpc("consume_mail_rate_limit", {
      p_key: key,
      p_limit: rawKey.includes(":email:") ? 3 : 12,
      p_window_seconds: 3600,
    });
    if (error) throw new Error("Vérification anti-abus momentanément indisponible.");
    if (data !== true) return false;
  }
  return true;
}

async function sendToNotifyList(input: {
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}) {
  const key = readResendApiKey();

  const from = Deno.env.get("RESEND_FROM_EMAIL") || "LT GROUP <assistance@ltgroup-ci.com>";
  const messages = NOTIFY_LIST.map((to) => ({
    from,
    to: [to],
    subject: input.subject,
    html: input.html,
    text: input.text,
    ...(input.replyTo ? { reply_to: input.replyTo } : {}),
  }));

  // Un seul appel batch évite les rafales de 7 requêtes concurrentes
  // et permet de récupérer un identifiant Resend pour chaque destinataire.
  const response = await fetch("https://api.resend.com/emails/batch", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify(messages),
  });

  if (!response.ok) {
    const detail = await response.text();
    console.error("Resend batch rejected", {
      status: response.status,
      recipients: NOTIFY_LIST,
      subject: input.subject,
      detail: detail.slice(0, 1200),
    });
    throw new Error(`Resend batch ${response.status}: ${detail.slice(0, 800)}`);
  }

  const result = await response.json();
  const acceptedItems = Array.isArray(result?.data)
    ? result.data.filter((item: Record<string, unknown>) => typeof item?.id === "string")
    : [];
  console.info("Resend internal batch accepted", {
    subject: input.subject,
    expectedRecipients: NOTIFY_LIST.length,
    accepted: acceptedItems.length,
    emailIds: acceptedItems.map((item: Record<string, unknown>) => item.id),
  });

  if (acceptedItems.length !== NOTIFY_LIST.length) {
    throw new Error(
      `Resend batch incomplet : ${acceptedItems.length}/${NOTIFY_LIST.length} messages acceptés par l'API.`
    );
  }

  return { accepted: acceptedItems.length, failed: 0, ids: acceptedItems.map((item: Record<string, unknown>) => item.id) };
}

export default {
  fetch: withSupabase({ auth: ["user", "publishable"] }, async (req, ctx) => {
    if (req.method !== "POST") {
      return Response.json({ ok: false, message: "Méthode non autorisée." }, { status: 405 });
    }

    try {
      const body = (await req.json()) as Payload;
      const action = String(body.action || "");

      if (action === "contact") {
        const fullName = String(body.full_name || "").trim();
        const email = String(body.email || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return Response.json({ ok: false, message: "Adresse e-mail invalide." }, { status: 400 });
        }
        if (!(await enforcePublicRateLimit(ctx.supabaseAdmin, req, action, email))) {
          return Response.json({ ok: false, message: "Trop de demandes depuis cette adresse. Merci de réessayer plus tard." }, { status: 429 });
        }
        const phone = String(body.phone || "").trim();
        const company = String(body.company || "").trim();
        const subject = String(body.subject || "").trim();
        const projectType = String(body.project_type || "").trim();
        const budgetRange = String(body.budget_range || "").trim();
        const desiredDate = String(body.desired_date || "").trim();
        const message = String(body.message || "").trim();
        const requestType = body.request_type === "devis" ? "devis" : "contact";

        if (fullName.length < 2 || !email.includes("@") || message.length < 5) {
          return Response.json({ ok: false, message: "Données de demande invalides." }, { status: 400 });
        }

        const db = ctx.supabaseAdmin;
        const { error: insertError } = await db.from("messages").insert({
          request_type: requestType,
          full_name: fullName,
          email,
          phone: phone || null,
          company: company || null,
          subject: subject || null,
          project_type: projectType || null,
          budget_range: budgetRange || null,
          desired_date: desiredDate || null,
          message,
          status: "nouveau",
        });
        if (insertError) throw new Error(insertError.message);

        const lines = [
          `Nom : ${fullName}`,
          `E-mail : ${email}`,
          phone ? `Téléphone : ${phone}` : "",
          company ? `Structure : ${company}` : "",
          projectType ? `Type de projet : ${projectType}` : "",
          budgetRange ? `Budget : ${budgetRange}` : "",
          desiredDate ? `Date souhaitée : ${desiredDate}` : "",
          "",
          message,
        ].filter(Boolean);

        const subjectLine =
          requestType === "devis"
            ? `Nouvelle demande de devis — ${fullName}`
            : `Nouveau message — ${fullName}`;

        // La demande est déjà enregistrée en base. Les e-mails sont des notifications
        // secondaires : leur indisponibilité ne doit jamais faire croire au visiteur
        // que sa demande n'a pas été transmise.
        const emailResults = await Promise.allSettled([
          sendToNotifyList({
            replyTo: email,
            subject: subjectLine,
            text: lines.join("\n"),
            html: emailLayout(
              `<div style="padding:34px"><p style="color:#a47a28;text-transform:uppercase;letter-spacing:2px;font-size:11px;font-weight:700">Nouvelle demande</p>
              <h1 style="font-size:27px;line-height:1.25;margin:10px 0 20px">${escapeHtml(subjectLine)}</h1>
              <div style="font-size:15px;line-height:1.8;color:#59635e">${lines.map((line) => `<div>${escapeHtml(line)}</div>`).join("")}</div></div>`
            ),
          }),
          sendResend({
            to: email,
            replyTo: "contact@ltgroup-ci.com",
            subject: "Confirmation de votre demande — LT GROUP",
            text: `Bonjour ${fullName},\n\nNous confirmons la bonne réception de votre demande. L’équipe LT GROUP reviendra vers vous si nécessaire.\n\nLT GROUP — Light Terra Group\nBâtir la terre, éclairer l'avenir\ncontact@ltgroup-ci.com`,
            html: emailLayout(
              `<div style="padding:34px"><p style="color:#a47a28;text-transform:uppercase;letter-spacing:2px;font-size:11px;font-weight:700">Confirmation</p>
              <h1 style="font-size:28px;margin:10px 0 16px">Bonjour ${escapeHtml(fullName)},</h1>
              <p style="font-size:16px;line-height:1.7;color:#59635e">Nous confirmons la bonne réception de votre demande. L’équipe LT GROUP reviendra vers vous si nécessaire.</p>
              <div style="margin-top:28px;padding:18px;background:#f5f7f5;border-radius:12px"><strong>LT GROUP — Light Terra Group</strong><br><span style="color:#59635e">Bâtir la terre, éclairer l'avenir</span></div></div>`
            ),
          }),
        ]);

        if (emailResults[0].status === "rejected") {
          console.error("Devis saved but internal notification failed", emailResults[0].reason);
        }
        if (emailResults[1].status === "rejected") {
          console.error("Devis saved but visitor confirmation failed", emailResults[1].reason);
        }

        const confirmationSent = emailResults[1].status === "fulfilled";
        const teamNotified = emailResults[0].status === "fulfilled";
        return Response.json({
          ok: true,
          saved: true,
          confirmationSent,
          teamNotified,
          message: !teamNotified
            ? "Votre demande a bien été enregistrée, mais l'alerte interne n'a pas pu être envoyée. L'équipe technique a été avertie."
            : confirmationSent
              ? "Votre demande de devis a bien été enregistrée. Un e-mail de confirmation vous a été adressé."
              : "Votre demande de devis a bien été enregistrée. Notre équipe vous recontactera.",
        });
      }

      if (action === "newsletter_subscribe") {
        const fullName = String(body.full_name || "").trim();
        const email = String(body.email || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return Response.json({ ok: false, message: "Adresse e-mail invalide." }, { status: 400 });
        }
        if (!(await enforcePublicRateLimit(ctx.supabaseAdmin, req, action, email))) {
          return Response.json({ ok: false, message: "Trop de tentatives d'inscription. Merci de réessayer plus tard." }, { status: 429 });
        }
        const phone = String(body.phone || "").trim();
        if (fullName.length < 2 || !email.includes("@") || phone.length < 6) {
          return Response.json({ ok: false, message: "Informations d'inscription invalides." }, { status: 400 });
        }

        const db = ctx.supabaseAdmin;
        const { data: existing } = await db.from("newsletter_subscribers").select("*").eq("email", email).maybeSingle();

        if (existing?.welcome_sent_at && existing.status === "active") {
          return Response.json({ ok: true, alreadySubscribed: true, welcomeSent: false, message: "Cette adresse est déjà abonnée à la newsletter." });
        }

        const { data: subscriber, error } = await db.from("newsletter_subscribers").upsert({
          full_name: fullName,
          email,
          phone,
          status: "active",
          source: "website",
        }, { onConflict: "email" }).select("*").single();

        if (error || !subscriber) throw new Error(error?.message || "Inscription impossible.");

        if (subscriber.welcome_sent_at) {
          return Response.json({ ok: true, alreadySubscribed: true, welcomeSent: false, message: "Votre abonnement est déjà actif." });
        }

        const name = escapeHtml(fullName);
        await sendResend({
          to: email,
          replyTo: "contact@ltgroup-ci.com",
          subject: "Bienvenue dans la newsletter LT GROUP",
          unsubscribeId: subscriber.id,
          text: `Bonjour ${fullName},\n\nVotre inscription à la newsletter LT GROUP est confirmée. Vous recevrez nos principales actualités, opportunités et informations sur nos projets.\n\nLT GROUP — Light Terra Group\nAbidjan, Côte d’Ivoire\ncontact@ltgroup-ci.com\n\nSe désabonner : ${SITE_URL}/desabonnement?id=${subscriber.id}`,
          html: emailLayout(
            `<div style="padding:34px"><p style="color:#a47a28;text-transform:uppercase;letter-spacing:2px;font-size:11px;font-weight:700">Bienvenue</p>
            <h1 style="font-size:28px;margin:10px 0 16px">Bonjour ${name},</h1>
            <p style="font-size:16px;line-height:1.7;color:#59635e">Votre inscription à la newsletter LT GROUP est confirmée.</p>
            <p style="font-size:16px;line-height:1.7;color:#59635e">Vous recevrez nos principales actualités, opportunités et informations sur nos projets directement par e-mail.</p>
            <div style="margin-top:28px;padding:18px;background:#f5f7f5;border-radius:12px"><strong>LT GROUP</strong><br><span style="color:#59635e">Bâtir la terre, éclairer l'avenir</span></div></div>`
          ),
        });

        await sendToNotifyList({
          replyTo: email,
          subject: `Nouvelle inscription newsletter — ${fullName}`,
          text: `Nouvelle inscription à la newsletter\n\nNom : ${fullName}\nE-mail : ${email}\nTéléphone : ${phone}`,
          html: emailLayout(`<div style="padding:34px"><h1 style="font-size:24px">Nouvelle inscription newsletter</h1><p style="font-size:15px;line-height:1.8;color:#59635e">Nom : ${name}<br>E-mail : ${escapeHtml(email)}<br>Téléphone : ${escapeHtml(phone)}</p></div>`),
        }).catch((e) => console.error("notify newsletter", e));

        await db.from("newsletter_subscribers").update({ welcome_sent_at: new Date().toISOString(), status: "active" }).eq("id", subscriber.id);
        return Response.json({ ok: true, alreadySubscribed: false, welcomeSent: true, message: "Inscription confirmée. Un e-mail de bienvenue vient de vous être envoyé." });
      }

      if (action === "newsletter_broadcast") {
        if (!ctx.userClaims?.sub) {
          return Response.json({ ok: false, message: "Session administrateur requise." }, { status: 401 });
        }

        const db = ctx.supabaseAdmin;
        const { data: role } = await db.from("user_roles").select("role").eq("user_id", ctx.userClaims.sub).eq("role", "admin").maybeSingle();
        if (!role) return Response.json({ ok: false, message: "Accès administrateur requis." }, { status: 403 });

        const newsId = String(body.news_id || "");
        const { data: news, error: newsError } = await db.from("news").select("id,title,slug,excerpt,content,cover_image_url,image_url,published_at,is_published").eq("id", newsId).maybeSingle();
        if (newsError || !news || !news.is_published) return Response.json({ ok: true, sent: 0, skipped: true });

        const { data: subscribers } = await db.from("newsletter_subscribers").select("id,email,full_name").eq("status", "active");
        let sent = 0;

        for (const subscriber of subscribers ?? []) {
          const { data: delivery, error: deliveryError } = await db.from("newsletter_deliveries").upsert({
            subscriber_id: subscriber.id,
            news_id: news.id,
            status: "pending",
          }, { onConflict: "subscriber_id,news_id", ignoreDuplicates: true }).select("id,status").maybeSingle();

          if (deliveryError || !delivery || delivery.status === "sent") continue;

          try {
            const link = `${SITE_URL}/actualites/${encodeURIComponent(news.slug)}`;
            const name = escapeHtml(subscriber.full_name);
            const title = escapeHtml(news.title);
            const excerpt = escapeHtml(news.excerpt || news.content?.slice(0, 260) || "");
            const visual = news.cover_image_url || news.image_url;
            await sendResend({
              to: subscriber.email,
              replyTo: "contact@ltgroup-ci.com",
              subject: `LT GROUP — ${news.title}`,
              unsubscribeId: subscriber.id,
              text: `Bonjour ${subscriber.full_name},\n\n${news.title}\n\n${news.excerpt || news.content?.slice(0, 260) || ""}\n\nLire l’actualité : ${link}\n\nLT GROUP — Light Terra Group\nAbidjan, Côte d’Ivoire\ncontact@ltgroup-ci.com\n\nSe désabonner : ${SITE_URL}/desabonnement?id=${subscriber.id}`,
              html: emailLayout(
                ` ${visual ? `<img src="${escapeHtml(visual)}" alt="" style="display:block;width:100%;height:280px;object-fit:cover">` : ""}
                <div style="padding:34px"><p style="color:#a47a28;text-transform:uppercase;letter-spacing:2px;font-size:11px;font-weight:700">Actualité LT GROUP</p>
                <h1 style="font-size:27px;line-height:1.25;margin:10px 0 16px">${title}</h1>
                <p style="font-size:16px;line-height:1.7;color:#59635e">Bonjour ${name},</p>
                <p style="font-size:16px;line-height:1.7;color:#59635e">${excerpt}</p>
                <a href="${link}" style="display:inline-block;margin-top:18px;background:#b58a3a;color:#fff;text-decoration:none;padding:13px 20px;border-radius:8px;font-weight:700">Lire l'actualité</a></div>`
              ),
            });
            await db.from("newsletter_deliveries").update({ status: "sent", sent_at: new Date().toISOString(), error_message: null }).eq("id", delivery.id);
            sent++;
          } catch (error) {
            await db.from("newsletter_deliveries").update({
              status: "failed",
              error_message: error instanceof Error ? error.message.slice(0, 500) : "Erreur d'envoi",
            }).eq("id", delivery.id);
          }
        }

        return Response.json({ ok: true, sent });
      }

      if (action === "appointment_request") {
        const fullName = String(body.full_name || "").trim();
        const email = String(body.email || "").trim().toLowerCase();
        const phone = String(body.phone || "").trim();
        const company = String(body.company || "").trim();
        const subject = String(body.subject || "Rendez-vous").trim();
        const message = String(body.message || "").trim();
        const startsAt = String(body.starts_at || "");
        const endsAt = String(body.ends_at || "");
        if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.length < 6) {
          return Response.json({ ok: false, message: "Veuillez vérifier vos coordonnées." }, { status: 400 });
        }
        const start = new Date(startsAt);
        const end = new Date(endsAt);
        if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start <= new Date() || end <= start) {
          return Response.json({ ok: false, message: "Créneau de rendez-vous invalide." }, { status: 400 });
        }
        if (!(await enforcePublicRateLimit(ctx.supabaseAdmin, req, action, email))) {
          return Response.json({ ok: false, message: "Trop de demandes de rendez-vous. Merci de réessayer plus tard." }, { status: 429 });
        }
        const { data: booking, error } = await ctx.supabaseAdmin.from("appointments").insert({
          full_name: fullName, email, phone, company: company || null, subject,
          message: message || null, starts_at: start.toISOString(), ends_at: end.toISOString(), status: "pending",
        }).select("id,full_name,email,phone,company,subject,message,starts_at,ends_at,status").single();
        if (error || !booking) {
          if (error?.code === "23505") return Response.json({ ok: false, message: "Ce créneau vient d'être réservé. Merci d'en choisir un autre." }, { status: 409 });
          throw new Error(error?.message || "Impossible d'enregistrer le rendez-vous.");
        }
        const when = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Abidjan" }).format(start);
        const details = `Nom : ${fullName}\\nE-mail : ${email}\\nTéléphone : ${phone}\\nMotif : ${subject}\\nDate : ${when}\\n${message}`;
        const appointmentEmails = await Promise.allSettled([
          sendToNotifyList({
            replyTo: email,
            subject: `Nouvelle demande de rendez-vous — ${fullName}`,
            text: details,
            html: emailLayout(`<div style="padding:30px"><h1>Nouvelle demande de rendez-vous</h1><p style="line-height:1.8">${escapeHtml(details)}</p><p>Statut : en attente de validation.</p></div>`),
          }),
          sendResend({
            to: email, replyTo: "contact@ltgroup-ci.com",
            subject: "Votre demande de rendez-vous — LT GROUP",
            text: `Bonjour ${fullName},\\n\\nNous avons bien reçu votre demande de rendez-vous pour le ${when}. Elle est en attente de confirmation par notre équipe. Vous recevrez un nouvel e-mail dès qu'elle sera traitée.\\n\\nLT GROUP — Light Terra Group\\ncontact@ltgroup-ci.com`,
            html: emailLayout(`<div style="padding:30px"><h1>Bonjour ${escapeHtml(fullName)},</h1><p>Votre demande de rendez-vous a bien été reçue.</p><p><strong>${escapeHtml(when)}</strong></p><p>Notre équipe vous confirmera le créneau par e-mail.</p></div>`),
          }),
        ]);
        const teamNotified = appointmentEmails[0].status === "fulfilled";
        const visitorConfirmationSent = appointmentEmails[1].status === "fulfilled";
        if (!teamNotified) console.error("Appointment saved but team notification failed", appointmentEmails[0].reason);
        if (!visitorConfirmationSent) console.error("Appointment saved but visitor confirmation failed", appointmentEmails[1].reason);
        return Response.json({
          ok: true,
          appointment_id: booking.id,
          teamNotified,
          visitorConfirmationSent,
          message: !teamNotified
            ? "Votre rendez-vous est enregistré, mais l'équipe n'a pas encore reçu l'alerte interne."
            : "Votre demande de rendez-vous a été enregistrée.",
        });
      }

      if (action === "appointment_reminders") {
        const expected = Deno.env.get("APPOINTMENT_CRON_SECRET");
        const supplied = req.headers.get("x-appointment-cron-secret");
        if (!expected || !supplied || supplied !== expected) {
          return Response.json({ ok: false, message: "Accès automatisation refusé." }, { status: 401 });
        }
        const now = Date.now();
        const from = new Date(now + 25 * 60 * 1000).toISOString();
        const to = new Date(now + 35 * 60 * 1000).toISOString();
        const { data: due, error } = await ctx.supabaseAdmin.from("appointments")
          .select("id,full_name,email,starts_at,subject")
          .eq("status", "confirmed").is("reminder_sent_at", null)
          .gte("starts_at", from).lte("starts_at", to).limit(100);
        if (error) throw new Error(error.message);
        let sent = 0;
        for (const booking of due ?? []) {
          const { data: claimed } = await ctx.supabaseAdmin.from("appointments")
            .update({ reminder_sent_at: new Date().toISOString(), updated_at: new Date().toISOString() })
            .eq("id", booking.id).is("reminder_sent_at", null).select("id").maybeSingle();
          if (!claimed) continue;
          const when = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Abidjan" }).format(new Date(booking.starts_at));
          const reminderText = `Rappel : votre rendez-vous LT GROUP est prévu dans 30 minutes, le ${when}.\\n\\nMotif : ${booking.subject}\\n\\nLIGHT TERRA GROUP SARL\\ncontact@ltgroup-ci.com`;
          const results = await Promise.allSettled([
            sendResend({ to: booking.email, replyTo: "contact@ltgroup-ci.com", subject: "Rappel : votre rendez-vous dans 30 minutes — LT GROUP", text: `Bonjour ${booking.full_name},\\n\\n${reminderText}`, html: emailLayout(`<div style="padding:30px"><h1>Votre rendez-vous approche</h1><p>Bonjour ${escapeHtml(booking.full_name)},</p><p>Votre rendez-vous est prévu dans <strong>30 minutes</strong>.</p><p><strong>${escapeHtml(when)}</strong></p><p>${escapeHtml(booking.subject)}</p></div>`) }),
            sendToNotifyList({ subject: `Rappel rendez-vous dans 30 minutes — ${booking.full_name}`, text: reminderText, html: emailLayout(`<div style="padding:30px"><h1>Rendez-vous dans 30 minutes</h1><p>${escapeHtml(booking.full_name)} — ${escapeHtml(booking.email)}</p><p>${escapeHtml(when)}</p></div>`) }),
          ]);
          if (results.some((result) => result.status === "fulfilled")) sent++;
          else {
            await ctx.supabaseAdmin.from("appointments").update({ reminder_sent_at: null }).eq("id", booking.id);
            console.error("Appointment reminder failed", booking.id);
          }
        }
        return Response.json({ ok: true, sent, checked: due?.length ?? 0 });
      }

      if (action === "appointment_decision") {
        const { data: authData, error: authError } = await ctx.supabase.auth.getUser();
        const authenticatedUserId = authData?.user?.id ?? ctx.userClaims?.sub ?? null;
        if (authError || !authenticatedUserId) {
          console.error("Admin appointment action rejected: no verified user", { authError: authError?.message });
          return Response.json({ ok: false, message: "Session administrateur requise. Reconnectez-vous puis réessayez." }, { status: 401 });
        }
        const { data: roleRows, error: roleError } = await ctx.supabaseAdmin
          .from("user_roles").select("role").eq("user_id", authenticatedUserId).in("role", ["admin", "super_admin"]);
        if (roleError) {
          console.error("appointment_decision role lookup failed", { code: roleError.code, message: roleError.message, details: roleError.details, hint: roleError.hint });
          throw new Error("Vérification du rôle administrateur impossible.");
        }
        if (!Array.isArray(roleRows) || roleRows.length === 0) {
          return Response.json({ ok: false, message: "Accès administrateur requis." }, { status: 403 });
        }

        const id = String(body.appointment_id || "");
        const requestedStatus = String(body.status || "");
        const adminNote = String(body.admin_note || "").trim();
        const isReschedule = requestedStatus === "reschedule";
        if (!id || (!isReschedule && !["confirmed", "declined", "cancelled"].includes(requestedStatus))) {
          return Response.json({ ok: false, message: "Décision de rendez-vous invalide." }, { status: 400 });
        }
        const { data: booking, error: readError } = await ctx.supabaseAdmin.from("appointments").select("*").eq("id", id).maybeSingle();
        if (readError || !booking) return Response.json({ ok: false, message: "Rendez-vous introuvable." }, { status: 404 });

        let startsAt = booking.starts_at;
        let endsAt = booking.ends_at;
        const nextStatus = isReschedule ? "pending" : requestedStatus;
        if (isReschedule) {
          const nextStart = new Date(String(body.starts_at || ""));
          const nextEnd = new Date(String(body.ends_at || ""));
          if (!Number.isFinite(nextStart.getTime()) || !Number.isFinite(nextEnd.getTime()) || nextStart <= new Date() || nextEnd <= nextStart) {
            return Response.json({ ok: false, message: "Le nouveau créneau est invalide ou déjà passé." }, { status: 400 });
          }
          const { data: conflict, error: conflictError } = await ctx.supabaseAdmin.from("appointments")
            .select("id").neq("id", id).in("status", ["pending", "confirmed"])
            .lt("starts_at", nextEnd.toISOString()).gt("ends_at", nextStart.toISOString()).limit(1).maybeSingle();
          if (conflictError) throw new Error("Vérification de disponibilité impossible : " + conflictError.message);
          if (conflict) return Response.json({ ok: false, message: "Ce créneau chevauche un autre rendez-vous déjà réservé. Choisissez un autre horaire." }, { status: 409 });
          startsAt = nextStart.toISOString();
          endsAt = nextEnd.toISOString();
        }

        const note = isReschedule
          ? [adminNote, "Nouveau créneau proposé par l’équipe LT GROUP. En attente du retour du client."].filter(Boolean).join("\n")
          : adminNote || null;
        const { error: updateError } = await ctx.supabaseAdmin.from("appointments").update({
          status: nextStatus,
          starts_at: startsAt,
          ends_at: endsAt,
          admin_note: note,
          confirmation_sent_at: nextStatus === "confirmed" ? new Date().toISOString() : (isReschedule ? null : booking.confirmation_sent_at),
          updated_at: new Date().toISOString(),
        }).eq("id", id);
        if (updateError) throw new Error("Le rendez-vous n’a pas pu être mis à jour : " + updateError.message);

        const dateFormat = (value: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Abidjan" }).format(new Date(value));
        const when = dateFormat(startsAt);
        const statusText = isReschedule ? "un nouveau créneau vous est proposé" : requestedStatus === "confirmed" ? "confirmé" : requestedStatus === "declined" ? "non disponible" : "annulé";
        const subject = isReschedule ? "Proposition d’un nouveau créneau — LT GROUP" : "Votre rendez-vous LT GROUP est " + statusText;
        const visitorText = isReschedule
          ? "Bonjour " + booking.full_name + ",\n\nNotre équipe vous propose un nouveau créneau pour votre rendez-vous : " + when + ".\nMerci de répondre à cet e-mail pour confirmer si cet horaire vous convient. Votre rendez-vous est en attente de votre retour.\n" + (adminNote ? "\nMessage : " + adminNote : "") + "\n\nLIGHT TERRA GROUP SARL\ncontact@ltgroup-ci.com"
          : "Bonjour " + booking.full_name + ",\n\nVotre rendez-vous du " + when + " est " + statusText + "." + (adminNote ? "\nMessage : " + adminNote : "") + "\n\nLIGHT TERRA GROUP SARL";
        const visitorHtml = '<div style="padding:30px"><h1>Bonjour ' + escapeHtml(booking.full_name) + ',</h1><p>' + (isReschedule ? "Notre équipe vous propose un nouveau créneau pour votre rendez-vous :" : "Votre rendez-vous est " + statusText + " :") + '</p><p><strong>' + escapeHtml(when) + '</strong></p>' + (isReschedule ? "<p>Merci de répondre à cet e-mail pour confirmer si cet horaire vous convient.</p>" : "") + (adminNote ? "<p>" + escapeHtml(adminNote) + "</p>" : "") + "</div>";
        const teamText = isReschedule
          ? "Nouveau créneau proposé à " + booking.full_name + " (" + booking.email + ") : " + when + ". Statut : en attente du retour du client.\n" + adminNote
          : "Le rendez-vous de " + booking.full_name + " (" + booking.email + ") du " + when + " est " + statusText + ".\n" + adminNote;
        const teamHtml = '<div style="padding:30px"><h1>' + (isReschedule ? "Nouveau créneau proposé" : "Rendez-vous " + statusText) + '</h1><p>' + escapeHtml(booking.full_name) + " — " + escapeHtml(booking.email) + "</p><p>" + escapeHtml(when) + "</p><p>" + escapeHtml(adminNote) + "</p></div>";
        const notificationResults = await Promise.allSettled([
          sendResend({ to: booking.email, replyTo: "contact@ltgroup-ci.com", subject, text: visitorText, html: emailLayout(visitorHtml) }),
          sendToNotifyList({ subject: (isReschedule ? "Nouveau créneau proposé" : "Rendez-vous " + statusText) + " — " + booking.full_name, text: teamText, html: emailLayout(teamHtml) }),
        ]);
        const visitorNotified = notificationResults[0].status === "fulfilled";
        const teamNotified = notificationResults[1].status === "fulfilled";
        if (!visitorNotified) console.error("Appointment visitor notification failed after database update", notificationResults[0].reason);
        if (!teamNotified) console.error("Appointment team notification failed after database update", notificationResults[1].reason);

        // Database updates remain successful even when the mail provider is unavailable.
        return Response.json({
          ok: true,
          saved: true,
          visitorNotified,
          teamNotified,
          status: nextStatus,
          starts_at: startsAt,
          ends_at: endsAt,
          message: isReschedule
            ? visitorNotified ? "Nouveau créneau enregistré et proposition envoyée au client." : "Nouveau créneau enregistré, mais l’e-mail de proposition n’a pas été envoyé."
            : visitorNotified && teamNotified ? "Décision enregistrée et notifications envoyées."
            : visitorNotified ? "Décision enregistrée et e-mail client envoyé, mais la notification interne a échoué."
            : "Décision enregistrée, mais l’e-mail client n’a pas été envoyé. Vérifiez la configuration d’envoi.",
        });
      }

      if (action === "admin_reply") {
        const { data: replyAuthData, error: replyAuthError } = await ctx.supabase.auth.getUser();
        const replyUserId = replyAuthData?.user?.id ?? ctx.userClaims?.sub ?? null;
        if (replyAuthError || !replyUserId) {
          console.error("Admin reply rejected: no verified user", { authError: replyAuthError?.message });
          return Response.json({ ok: false, message: "Session administrateur requise. Reconnectez-vous puis réessayez." }, { status: 401 });
        }
        const { data: replyRoleRows, error: replyRoleError } = await ctx.supabaseAdmin
          .from("user_roles")
          .select("role")
          .eq("user_id", replyUserId)
          .in("role", ["admin", "super_admin"]);
        if (replyRoleError) {
          console.error("admin_reply role lookup failed", {
            code: replyRoleError.code, message: replyRoleError.message, details: replyRoleError.details, hint: replyRoleError.hint,
            userId: replyUserId,
          });
          throw new Error("Vérification du rôle administrateur impossible.");
        }
        if (!Array.isArray(replyRoleRows) || replyRoleRows.length === 0) {
          return Response.json({ ok: false, message: "Accès administrateur requis." }, { status: 403 });
        }
        const email = String(body.email || "").trim().toLowerCase();
        const fullName = String(body.full_name || "Visiteur").trim();
        const subject = String(body.subject || "LIGHT TERRA GROUP").trim();
        const reply = String(body.reply || "").trim();
        if (!email.includes("@") || reply.length < 2) {
          return Response.json({ ok: false, message: "Réponse ou e-mail invalide." }, { status: 400 });
        }

        const clientEmail = {
          to: email,
          replyTo: "contact@ltgroup-ci.com",
          subject: `Réponse à votre demande — ${subject}`,
          text: `Bonjour ${fullName},\\n\\n${reply}\\n\\n--\\nLT GROUP — Light Terra Group\\nBâtir la terre, éclairer l'avenir\\ncontact@ltgroup-ci.com`,
          html: emailLayout(
            `<div style="padding:34px"><p style="color:#a47a28;text-transform:uppercase;letter-spacing:2px;font-size:11px;font-weight:700">Réponse LT GROUP</p>
            <h1 style="font-size:28px;margin:10px 0 16px">Bonjour ${escapeHtml(fullName)},</h1>
            <div style="font-size:16px;line-height:1.8;color:#59635e;white-space:pre-line">${escapeHtml(reply)}</div>
            <div style="margin-top:28px;padding:18px;background:#f5f7f5;border-radius:12px"><strong>LT GROUP — Light Terra Group</strong><br><span style="color:#59635e">Bâtir la terre, éclairer l'avenir</span><br><span style="color:#8a938e;font-size:12px">contact@ltgroup-ci.com</span></div></div>`
          ),
        };
        await sendResend(clientEmail);
        const teamNotified = await sendToNotifyList({
          subject: `Copie interne — réponse client — ${fullName}`,
          text: `Une réponse a été envoyée à un client.\\n\\nClient : ${fullName}\\nE-mail : ${email}\\nObjet : ${subject}\\n\\nRéponse :\\n${reply}`,
          html: emailLayout(`<div style="padding:34px"><h1>Copie interne — réponse client</h1><p><strong>Client :</strong> ${escapeHtml(fullName)}<br><strong>E-mail :</strong> ${escapeHtml(email)}<br><strong>Objet :</strong> ${escapeHtml(subject)}</p><div style="white-space:pre-line;line-height:1.8">${escapeHtml(reply)}</div></div>`),
        }).then(() => true).catch((error) => {
          console.error("Client reply sent but internal notification failed", error);
          return false;
        });
        return Response.json({
          ok: true,
          teamNotified,
          message: teamNotified
            ? "Réponse envoyée au client et copie transmise à l'équipe."
            : "Réponse envoyée au client, mais la copie interne n'a pas pu être transmise.",
        });
      }

      if (action === "assistant_confirmation") {
        const email = String(body.email || "").trim().toLowerCase();
        const fullName = String(body.full_name || "Visiteur").trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ ok: false, message: "E-mail invalide." }, { status: 400 });
        if (!(await enforcePublicRateLimit(ctx.supabaseAdmin, req, action, email))) {
          return Response.json({ ok: false, message: "Trop de confirmations demandées. Merci de réessayer plus tard." }, { status: 429 });
        }

        await sendResend({
          to: email,
          replyTo: "contact@ltgroup-ci.com",
          subject: "Votre demande a bien été prise en compte — LT GROUP",
          text: `Bonjour ${fullName},\n\nRaï, l’assistante virtuelle de LT GROUP, a bien enregistré vos informations. Notre équipe pourra reprendre votre demande si nécessaire.\n\nLT GROUP — Light Terra Group\nBâtir la terre, éclairer l'avenir\ncontact@ltgroup-ci.com`,
          html: emailLayout(
            `<div style="padding:34px"><h1 style="font-size:28px;margin:0 0 16px">Bonjour ${escapeHtml(fullName)},</h1><p style="font-size:16px;line-height:1.7;color:#59635e">Raï, l’assistante virtuelle de LT GROUP, a bien enregistré vos informations. Notre équipe pourra reprendre votre demande si nécessaire.</p></div>`
          ),
        });
        await sendToNotifyList({
          replyTo: email,
          subject: `Nouveau contact via Raï — ${fullName}`,
          text: `Un visiteur a laissé ses coordonnées à Raï (assistante du site).\n\nNom : ${fullName}\nE-mail : ${email}\nTéléphone : ${String(body.phone || "")}`,
          html: emailLayout(`<div style="padding:34px"><h1 style="font-size:24px">Nouveau contact via Raï</h1><p style="font-size:15px;line-height:1.8;color:#59635e">Nom : ${escapeHtml(fullName)}<br>E-mail : ${escapeHtml(email)}<br>Téléphone : ${escapeHtml(String(body.phone || ""))}</p></div>`),
        }).catch((e) => console.error("notify assistant", e));
        return Response.json({ ok: true });
      }

      return Response.json({ ok: false, message: "Action inconnue." }, { status: 400 });
    } catch (error) {
      console.error("ltgroup-mail error", error);
      return Response.json({
        ok: false,
        message: error instanceof Error ? error.message : "Service d'e-mail momentanément indisponible.",
      }, { status: 500 });
    }
  }),
};
