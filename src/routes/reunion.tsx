import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Video, Copy, ShieldCheck, Users } from "lucide-react";

declare global {
  interface Window {
    JitsiMeetExternalAPI?: new (domain: string, options: Record<string, unknown>) => {
      dispose: () => void;
      executeCommand: (command: string, ...args: unknown[]) => void;
      addEventListener: (event: string, callback: (event?: any) => void) => void;
    };
  }
}

export const Route = createFileRoute("/reunion")({
  head: () => ({ meta: [{ title: "LT Réunion — Visioconférence" }, { name: "description", content: "Réunions en ligne de LIGHT TERRA GROUP SARL." }] }),
  component: MeetingPage,
});

function MeetingPage() {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<InstanceType<NonNullable<Window["JitsiMeetExternalAPI"]>> | null>(null);
  const [room, setRoom] = useState("");
  const [name, setName] = useState("");
  const [joined, setJoined] = useState(false);
  const [status, setStatus] = useState("Aucune réunion en cours");
  const [error, setError] = useState("");

  useEffect(() => () => { api.current?.dispose(); api.current = null; }, []);

  const createRoom = () => {
    const id = globalThis.crypto?.randomUUID?.().replaceAll("-", "") ?? Math.random().toString(36).slice(2) + Date.now().toString(36);
    setRoom("LTG-" + id);
    setError("");
  };

  const join = () => {
    if (!room.trim() || !name.trim() || !host.current) return;
    setError("");
    const start = () => {
      if (!host.current || !window.JitsiMeetExternalAPI) {
        setError("Le service de visioconférence n'a pas pu être chargé. Vérifie ta connexion puis réessaie.");
        return;
      }
      api.current?.dispose();
      host.current.innerHTML = "";
      const instance = new window.JitsiMeetExternalAPI("meet.jit.si", {
        roomName: room.trim(),
        parentNode: host.current,
        width: "100%",
        height: "100%",
        userInfo: { displayName: name.trim() },
        configOverwrite: {
          prejoinConfig: { enabled: true },
          startWithAudioMuted: true,
          startWithVideoMuted: true,
          enableWelcomePage: false,
          disableDeepLinking: true,
        },
        interfaceConfigOverwrite: {
          SHOW_JITSI_WATERMARK: false,
          SHOW_BRAND_WATERMARK: false,
          MOBILE_APP_PROMO: false,
          TOOLBAR_BUTTONS: ["microphone", "camera", "desktop", "fullscreen", "hangup", "chat", "raisehand", "tileview", "participants-pane", "settings", "videoquality", "recording", "security", "mute-everyone", "select-background", "reactions"],
        },
      });
      api.current = instance;
      instance.addEventListener("videoConferenceJoined", () => { setJoined(true); setStatus("Réunion en cours"); });
      instance.addEventListener("videoConferenceLeft", () => { setJoined(false); setStatus("Réunion terminée"); });
      instance.addEventListener("readyToClose", () => { setJoined(false); setStatus("Réunion terminée"); });
    };
    if (window.JitsiMeetExternalAPI) start();
    else {
      const existing = document.querySelector<HTMLScriptElement>('script[data-jitsi-api="true"]');
      if (existing) {
        existing.addEventListener("load", start, { once: true });
        existing.addEventListener("error", () => setError("Impossible de charger le service de réunion."), { once: true });
      } else {
        const script = document.createElement("script");
        script.src = "https://meet.jit.si/external_api.js";
        script.async = true;
        script.dataset.jitsiApi = "true";
        script.onload = start;
        script.onerror = () => setError("Impossible de charger le service de réunion.");
        document.head.appendChild(script);
      }
    }
  };

  const copyLink = async () => {
    if (!room) return;
    const url = location.origin + "/reunion?room=" + encodeURIComponent(room);
    try { await navigator.clipboard.writeText(url); setStatus("Lien de réunion copié"); }
    catch { setError("La copie automatique a échoué. Copie le lien affiché dans la barre d'adresse après avoir rejoint."); }
  };

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const invited = params.get("room");
    if (invited) setRoom(invited.slice(0, 100));
  }, []);

  return (
    <main className="min-h-screen bg-[#edf0ed] p-3 text-[#1f2923] sm:p-5">
      <div className="mx-auto max-w-6xl space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#87948b] bg-white px-4 py-3 shadow-sm">
          <div className="flex items-center gap-3"><div className="rounded-xl bg-[#203b2c] p-2.5 text-white"><Video className="h-5 w-5"/></div><div><p className="text-xs font-semibold uppercase tracking-widest text-[#526057]">LIGHT TERRA GROUP SARL</p><h1 className="text-lg font-bold">LT Réunion</h1></div></div>
          <a href="/admin" className="text-sm font-semibold text-[#304638] underline">Administration</a>
        </header>
        <section className="grid gap-3 lg:grid-cols-[300px_1fr]">
          <aside className="space-y-3 rounded-2xl border border-[#87948b] bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4"/> Réunion par lien d’invitation</div>
            <p className="text-xs leading-5 text-[#526057]">Crée une salle avec un identifiant aléatoire et transmets le lien uniquement aux participants concernés. Le lien n’est pas une authentification individuelle : toute personne qui le détient peut tenter de rejoindre.</p>
            <label className="block text-xs font-semibold">Ton nom affiché<input value={name} onChange={e=>setName(e.target.value)} placeholder="Nom et prénom" className="mt-1.5 h-10 w-full rounded-lg border border-[#87948b] bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-[#526d5b]"/></label>
            <label className="block text-xs font-semibold">Code de réunion<input value={room} onChange={e=>setRoom(e.target.value)} placeholder="Créer ou saisir un code" className="mt-1.5 h-10 w-full rounded-lg border border-[#87948b] bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-[#526d5b]"/></label>
            <button type="button" onClick={createRoom} className="w-full rounded-lg border border-[#87948b] px-3 py-2.5 text-sm font-semibold hover:bg-[#edf0ed]">Créer une salle</button>
            <button type="button" disabled={!room.trim() || !name.trim()} onClick={join} className="w-full rounded-lg bg-[#203b2c] px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-40">Rejoindre la réunion</button>
            <button type="button" disabled={!room.trim()} onClick={copyLink} className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#87948b] px-3 py-2.5 text-sm font-semibold hover:bg-[#edf0ed] disabled:opacity-40"><Copy className="h-4 w-4"/> Copier le lien d'invitation</button>
            {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-2 text-xs text-red-800">{error}</p>}
            <p className="text-xs text-[#657168]">{status}</p>
            <div className="rounded-lg bg-[#f1f3f1] p-3 text-[11px] leading-5 text-[#4c5850]"><strong>Commandes disponibles dans la réunion</strong><br/>Micro et caméra, partage d'écran, discussion, réactions, main levée, affichage des participants et commandes de l'hôte selon les droits accordés par le service.</div>
          </aside>
          <section className="min-w-0 overflow-hidden rounded-2xl border border-[#87948b] bg-[#17231c] shadow-sm">
            <div className="flex h-12 items-center justify-between border-b border-[#56645a] px-4 text-xs text-white"><span className="flex items-center gap-2"><Users className="h-4 w-4"/> Espace de visioconférence</span>{joined ? <span className="text-emerald-300">Connecté</span> : <span className="text-white/60">En attente</span>}</div>
            <div ref={host} className="h-[62vh] min-h-[420px] w-full bg-[#17231c] sm:h-[72vh]"/>
            {!joined && <div className="pointer-events-none -mt-[62vh] flex h-[62vh] min-h-[420px] items-center justify-center text-center text-sm text-white/70 sm:-mt-[72vh] sm:h-[72vh]"><div><Video className="mx-auto mb-3 h-10 w-10 opacity-60"/>Crée une salle ou saisis le code reçu pour démarrer.</div></div>}
          </section>
        </section>
        <p className="text-center text-[11px] text-[#59665d]">Service de réunion tiers Jitsi Meet · Connexion chiffrée HTTPS. Ne partage pas le lien publiquement : toute personne qui le possède peut tenter de rejoindre la salle.</p>
      </div>
    </main>
  );
}
