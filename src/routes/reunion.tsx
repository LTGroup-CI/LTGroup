import { useEffect, useRef, useState } from "react";
import { CommShell } from "@/components/comm/CommShell";
import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { mailSend, meetingRoomCreate, meetingRoomList, meetingParticipantAdd, meetingParticipantStatus } from "@/lib/mail.functions";
import { useServerFn } from "@tanstack/react-start";
import { Video, Copy, Plus, Users, Mic, MicOff, Video as Camera, VideoOff, PhoneOff, MonitorUp, Send, X, CalendarDays, Mail, Link2, Check } from "lucide-react";

import { BriefcaseBusiness, HardDrive } from "lucide-react";

type Peer = { id: string; name: string; email?: string; stream?: MediaStream };
type MeetingRoom = { id: string; room_code: string; title: string; meeting_participants: { id: string; email: string; invitation_status: string }[] };
type Signal = { type: string; from: string; to?: string; name?: string; email?: string; description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };

export const Route = createFileRoute("/reunion")({
  head: () => ({ meta: [{ title: "LT GROUP — Visioconférence" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: MeetingPage,
});

function MeetingPage() {
  const inviteMail = useServerFn(mailSend);
  const saveMeetingRoom = useServerFn(meetingRoomCreate);
  const fetchMeetingRooms = useServerFn(meetingRoomList);
  const saveParticipant = useServerFn(meetingParticipantAdd);
  const updateParticipantStatus = useServerFn(meetingParticipantStatus);
  // Aucune dépendance externe : pas de STUN/TURN tiers, connexion WebRTC directe.
  // Serveurs d'adressage publics et gratuits (sans compte ni clé) : indispensables pour relier deux réseaux différents.
  const iceServersRef = useRef<RTCIceServer[]>([
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
    { urls: "stun:stun.cloudflare.com:3478" },
    { urls: "stun:stun.nextcloud.com:443" },
  ]);
  const [room, setRoom] = useState(() => new URLSearchParams(typeof window === "undefined" ? "" : location.search).get("room") || "");
  const [name, setName] = useState("");
  const [meetingTitle, setMeetingTitle] = useState("Réunion LT GROUP");
  const [savedRooms, setSavedRooms] = useState<MeetingRoom[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [roomsError, setRoomsError] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [joined, setJoined] = useState(false);
  const [participants, setParticipants] = useState<Peer[]>([]);
  const [invitees, setInvitees] = useState<string[]>([]);
  const [inviteDraft, setInviteDraft] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatText, setChatText] = useState("");
  const [chat, setChat] = useState<{ name: string; text: string }[]>([]);
  const localVideo = useRef<HTMLVideoElement>(null);
  const localStream = useRef<MediaStream | null>(null);
  const channel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const peers = useRef(new Map<string, RTCPeerConnection>());
  const remoteStreams = useRef(new Map<string, MediaStream>());
  const pendingIce = useRef(new Map<string, RTCIceCandidateInit[]>());
  const myId = useRef(crypto.randomUUID());
  const currentName = useRef(name);
  currentName.current = name;

  const createRoom = async () => {
    let session: { token: string; email: string } | null = null;
    try { session = JSON.parse(localStorage.getItem("ltmail-session") || "null"); } catch { /* Session storage may be unavailable or contain invalid data. */ }
    if (!session?.token) { setNotice("Connectez-vous à LT Mail pour créer et enregistrer une réunion."); return; }
    const id = "LTG-" + crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase();
    const url = location.origin + "/reunion?room=" + encodeURIComponent(id);
    setInviteBusy(true);
    try {
      await saveMeetingRoom({ data: { token: session.token, room_code: id, title: meetingTitle || "Réunion LT GROUP", meeting_url: url, starts_at: scheduledAt ? new Date(scheduledAt).toISOString() : null } });
      setRoom(id);
      history.replaceState({}, "", "/reunion?room=" + id);
      setNotice("Réunion créée et enregistrée. Ajoutez les participants puis envoyez leurs invitations.");
      await refreshSavedRooms();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Création impossible.";
      if (handleExpiredSession(message)) setNotice("Session LT Mail expirée. Reconnectez-vous pour enregistrer cette réunion.");
      else setNotice(message);
    }
    finally { setInviteBusy(false); }
  };

  const sendSignal = async (signal: Signal) => {
    if (channel.current) await channel.current.send({ type: "broadcast", event: "signal", payload: signal });
  };

  const makePeer = (peerId: string, peerName: string) => {
    let pc = peers.current.get(peerId);
    if (pc) return pc;
    pc = new RTCPeerConnection({ iceServers: iceServersRef.current });
    peers.current.set(peerId, pc);
    localStream.current?.getTracks().forEach(track => pc!.addTrack(track, localStream.current!));
    pc.onicecandidate = event => { if (event.candidate) void sendSignal({ type: "ice", from: myId.current, to: peerId, candidate: event.candidate.toJSON() }); };
    pc.ontrack = event => {
      const stream = event.streams[0];
      if (!stream) return;
      remoteStreams.current.set(peerId, stream);
      setParticipants(list => [...list.filter(p => p.id !== peerId), { id: peerId, name: peerName, stream }]);
    };
    pc.onconnectionstatechange = () => {
      if (["failed", "closed", "disconnected"].includes(pc!.connectionState)) {
        setParticipants(list => list.filter(p => p.id !== peerId));
        if (pc!.connectionState === "failed") setNotice("Connexion directe impossible avec " + peerName + " : son réseau bloque les appels directs. Essayez le même réseau Wi-Fi ou une autre connexion.");
      }
    };
    setParticipants(list => [...list.filter(p => p.id !== peerId), { id: peerId, name: peerName }]);
    return pc;
  };

  const join = async () => {
    if (!room.trim() || !name.trim()) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      localStream.current = stream;
      if (localVideo.current) localVideo.current.srcObject = stream;
      const roomChannel = supabase.channel("ltgroup-meeting-" + room.trim().toLowerCase(), { config: { broadcast: { self: false } } });
      roomChannel.on("broadcast", { event: "signal" }, async ({ payload }) => {
        const msg = payload as Signal;
        if (!msg || msg.from === myId.current || (msg.to && msg.to !== myId.current)) return;
        if (msg.type === "join") {
          await sendSignal({ type: "hello", from: myId.current, to: msg.from, name: currentName.current });
          if (myId.current < msg.from) {
            const pc = makePeer(msg.from, msg.name || "Participant");
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            await sendSignal({ type: "offer", from: myId.current, to: msg.from, name: currentName.current, description: offer });
          }
        } else if (msg.type === "hello") {
          makePeer(msg.from, msg.name || "Participant");
        } else if (msg.type === "offer" && msg.description) {
          const pc = makePeer(msg.from, msg.name || "Participant");
          await pc.setRemoteDescription(msg.description);
          const queued = pendingIce.current.get(msg.from) || [];
          for (const candidate of queued) await pc.addIceCandidate(candidate).catch(() => undefined);
          pendingIce.current.delete(msg.from);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendSignal({ type: "answer", from: myId.current, to: msg.from, description: answer });
        } else if (msg.type === "answer" && msg.description) {
          const pc = peers.current.get(msg.from);
          if (pc) {
            await pc.setRemoteDescription(msg.description);
            const queued = pendingIce.current.get(msg.from) || [];
            for (const candidate of queued) await pc.addIceCandidate(candidate).catch(() => undefined);
            pendingIce.current.delete(msg.from);
          }
        } else if (msg.type === "ice" && msg.candidate) {
          const pc = peers.current.get(msg.from);
          if (pc?.remoteDescription) await pc.addIceCandidate(msg.candidate).catch(() => undefined);
          else pendingIce.current.set(msg.from, [...(pendingIce.current.get(msg.from) || []), msg.candidate]);
        } else if (msg.type === "chat" && msg.name) {
          setChat(list => [...list, { name: msg.name!, text: msg.email || "" }]);
        } else if (msg.type === "leave") {
          peers.current.get(msg.from)?.close();
          peers.current.delete(msg.from);
          setParticipants(list => list.filter(p => p.id !== msg.from));
        }
      });
      const status = await new Promise<string>(resolve => { roomChannel.subscribe(s => resolve(String(s))); });
      if (status !== "SUBSCRIBED") throw new Error("Connexion à la salle impossible.");
      channel.current = roomChannel;
      setJoined(true);
      await sendSignal({ type: "join", from: myId.current, name: name.trim() });
      setNotice("");
    } catch {
      setNotice("Impossible de démarrer la réunion. Vérifiez les autorisations du navigateur et réessayez.");
      localStream.current?.getTracks().forEach(t => t.stop());
    }
  };

  const leave = async () => {
    await sendSignal({ type: "leave", from: myId.current });
    peers.current.forEach(pc => pc.close());
    peers.current.clear();
    pendingIce.current.clear();
    localStream.current?.getTracks().forEach(t => t.stop());
    localStream.current = null;
    if (channel.current) await supabase.removeChannel(channel.current);
    channel.current = null;
    setParticipants([]);
    setJoined(false);
    setSharing(false);
  };

  useEffect(() => () => {
    peers.current.forEach(pc => pc.close());
    localStream.current?.getTracks().forEach(t => t.stop());
    if (channel.current) void supabase.removeChannel(channel.current);
  }, []);

  const handleExpiredSession = (message: string) => {
    if (!/session expirée|session invalide/i.test(message)) return false;
    try { localStorage.removeItem("ltmail-session"); } catch { /* Stockage local indisponible. */ }
    setSavedRooms([]);
    setRoomsError("Votre session LT Mail n'est plus valide. Reconnectez-vous à votre messagerie, puis revenez ici.");
    return true;
  };

  const refreshSavedRooms = async () => {
    let session: { token: string } | null = null;
    try { session = JSON.parse(localStorage.getItem("ltmail-session") || "null"); } catch { /* Session locale indisponible. */ }
    if (!session?.token) {
      setRoomsError("Connectez-vous à LT Mail pour afficher les réunions de l'équipe.");
      setSavedRooms([]);
      return;
    }
    setRoomsLoading(true);
    setRoomsError("");
    try {
      const rooms = await fetchMeetingRooms({ data: { token: session.token } });
      setSavedRooms(rooms as MeetingRoom[]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erreur inconnue.";
      if (!handleExpiredSession(message)) setRoomsError(message);
    } finally {
      setRoomsLoading(false);
    }
  };

  useEffect(() => {
    void refreshSavedRooms();
  }, []);

  const addInvitee = () => {
    const value = inviteDraft.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return;
    setInvitees(list => list.includes(value) ? list : [...list, value]);
    setInviteDraft("");
  };

  const sendInvitations = async () => {
    if (!invitees.length || !room) return;
    let session: { token: string; email: string } | null = null;
    try { session = JSON.parse(localStorage.getItem("ltmail-session") || "null"); } catch { /* Browser storage or session data may be unavailable. */ }
    if (!session?.token) { setNotice("Connectez-vous à LT Mail pour envoyer les invitations."); return; }
    setInviteBusy(true);
    const url = location.origin + "/reunion?room=" + encodeURIComponent(room);
    try {
      for (const email of invitees) await saveParticipant({ data: { token: session.token, room_code: room, email } });
      const result = await inviteMail({ data: { token: session.token, to: invitees.join(", "), subject: "Invitation à une visioconférence — " + meetingTitle, body: "Bonjour,\n\nVous êtes invité(e) à rejoindre : " + meetingTitle + " — LIGHT TERRA GROUP SARL.\n\nSalle : " + room + "\nAccès direct : " + url + "\n\nOuvrez le lien, indiquez votre nom et autorisez l'accès au micro et à la caméra.\n\nCordialement,\nLIGHT TERRA GROUP SARL" } });
      if (result.ok) {
        for (const email of invitees) await updateParticipantStatus({ data: { token: session.token, room_code: room, email, status: "sent" } });
        setNotice("Invitations envoyées à " + invitees.length + " participant(s).");
        setInvitees([]);
        await refreshSavedRooms();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "L'envoi des invitations a échoué. Vérifiez LT Mail.";
      if (handleExpiredSession(message)) setNotice("Session LT Mail expirée. Reconnectez-vous avant d'envoyer les invitations.");
      else setNotice(message);
    }
    finally { setInviteBusy(false); }
  };

  const toggleTrack = (kind: "audio" | "video") => {
    const track = localStream.current?.getTracks().find(t => t.kind === kind);
    if (track) { track.enabled = !track.enabled; if (kind === "audio") setMuted(!track.enabled); else setCameraOff(!track.enabled); }
  };

  const shareScreen = async () => {
    try {
      if (!sharing) {
        const screen = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const track = screen.getVideoTracks()[0];
        if (!track) return;
        peers.current.forEach(pc => {
          const sender = pc.getSenders().find(s => s.track?.kind === "video");
          if (sender) void sender.replaceTrack(track);
        });
        track.onended = () => setSharing(false);
        setSharing(true);
      } else {
        const camera = localStream.current?.getVideoTracks()[0];
        peers.current.forEach(pc => {
          const sender = pc.getSenders().find(s => s.track?.kind === "video");
          if (sender && camera) void sender.replaceTrack(camera);
        });
        setSharing(false);
      }
    } catch { setNotice("Le partage d'écran n'a pas pu être activé."); }
  };

  const sendChat = async () => {
    if (!chatText.trim()) return;
    setChat(list => [...list, { name: name || "Vous", text: chatText }]);
    await sendSignal({ type: "chat", from: myId.current, name: name || "Participant", email: chatText });
    setChatText("");
  };

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(location.origin + "/reunion?room=" + encodeURIComponent(room)); setNotice("Lien copié."); } catch { setNotice("Copie impossible."); }
  };

  return <CommShell active="reunion"><main className="min-h-dvh bg-[#0e1913] text-white">
    <header className="flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2 sm:px-7">
      <a href="/mail" className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#c5aa66] text-[#132219]"><Video className="h-5 w-5"/></span><span className="font-semibold tracking-wide">LT GROUP <span className="font-normal text-white/45">· Communication</span></span></a>
      <nav aria-label="Modules de communication" className="flex w-full flex-nowrap items-center justify-between gap-0 overflow-hidden text-[11px] sm:w-auto sm:justify-center sm:gap-2 sm:text-xs"><a href="/mail" title="Mail" aria-label="Mail" className="flex min-w-0 flex-1 items-center justify-center rounded-lg px-1.5 py-2 text-white/80 transition-all duration-200 hover:bg-[#c5aa66]/20 hover:text-[#e5d29b] sm:flex-none sm:px-3"><Mail className="h-4 w-4 shrink-0"/> <span className="hidden sm:inline">Mail</span></a><a href="/agenda" title="Agenda" aria-label="Agenda" className="flex min-w-0 flex-1 items-center justify-center rounded-lg px-1.5 py-2 text-white/65 hover:bg-white/10 sm:flex-none sm:px-3"><CalendarDays className="h-4 w-4 shrink-0"/> <span className="hidden sm:inline">Agenda</span></a><span title="Visio" aria-label="Visio" className="flex min-w-0 flex-1 items-center justify-center rounded-lg border border-[#c5aa66]/40 bg-[#c5aa66]/15 px-1.5 py-2 font-semibold text-[#e5d29b] shadow-[0_0_18px_rgba(197,170,102,.12)] sm:flex-none sm:px-3"><Video className="h-4 w-4 shrink-0"/> <span className="hidden sm:inline">Visio</span></span><a href="/workspace" title="Espace de travail" aria-label="Espace de travail" className="flex min-w-0 flex-1 items-center justify-center rounded-lg px-1.5 py-2 text-white/65 hover:bg-white/10 sm:flex-none sm:px-3"><BriefcaseBusiness className="h-4 w-4 shrink-0"/> <span className="hidden sm:inline">Espace de travail</span></a><a href="/drive" title="Drive" aria-label="Drive" className="flex min-w-0 flex-1 items-center justify-center rounded-lg px-1.5 py-2 text-white/65 hover:bg-white/10 sm:flex-none sm:px-3"><HardDrive className="h-4 w-4 shrink-0"/> <span className="hidden sm:inline">Drive</span></a>
      </nav>
    </header>
    <div className="mx-auto grid max-w-[1500px] gap-4 p-3 sm:p-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className="space-y-4 rounded-2xl border border-white/10 bg-[#17251c] p-4">
        <div className="flex items-center justify-between"><h1 className="text-lg font-semibold">Visioconférence</h1><span className="h-2 w-2 rounded-full bg-emerald-400"/></div>
        {!joined ? <div className="space-y-3">
          <label className="block text-xs text-white/65">Votre nom<input value={name} onChange={e=>setName(e.target.value)} placeholder="Nom et prénom" className="mt-1.5 h-10 w-full rounded-lg border border-white/15 bg-white/5 px-3 text-sm text-white outline-none"/></label>
          <label className="block text-xs text-white/65">Objet de la réunion<input value={meetingTitle} onChange={e=>setMeetingTitle(e.target.value)} placeholder="Objet / titre" className="mt-1.5 h-10 w-full rounded-lg border border-white/15 bg-white/5 px-3 text-sm text-white outline-none"/></label>
          <label className="block text-xs text-white/65">Date et heure (facultatif)<input type="datetime-local" value={scheduledAt} onChange={e=>setScheduledAt(e.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-white/15 bg-white/5 px-3 text-sm text-white outline-none"/></label>
          <button disabled={inviteBusy} onClick={()=>void createRoom()} className="w-full rounded-lg border border-[#c5aa66]/60 bg-[#c5aa66]/10 px-3 py-2.5 text-sm font-semibold text-[#e5d29b] disabled:opacity-40"><Plus className="mr-2 inline h-4 w-4"/>{inviteBusy ? "Création…" : "Créer et enregistrer la réunion"}</button>
          <label className="block text-xs text-white/65">Code de réunion à rejoindre<input value={room} onChange={e=>setRoom(e.target.value)} placeholder="Code reçu par invitation" className="mt-1.5 h-10 w-full rounded-lg border border-white/15 bg-white/5 px-3 text-sm text-white outline-none"/></label>
          <button disabled={!room.trim() || !name.trim()} onClick={join} className="w-full rounded-lg bg-[#c5aa66] px-3 py-3 text-sm font-semibold text-[#17251c] disabled:opacity-40">Rejoindre la réunion</button>
          {room.trim() && <div className="space-y-2 border-t border-white/10 pt-3"><div className="flex gap-2"><input value={inviteDraft} onChange={e=>setInviteDraft(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addInvitee()} placeholder="E-mail d’un participant" className="h-10 min-w-0 flex-1 rounded-lg border border-white/15 bg-white/5 px-3 text-xs text-white outline-none"/><button onClick={addInvitee} className="rounded-lg bg-white/10 px-3"><Plus className="h-4 w-4"/></button></div>{invitees.map(mail=><div key={mail} className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-2 text-xs">{mail}<button onClick={()=>setInvitees(list=>list.filter(x=>x!==mail))}><X className="h-3.5 w-3.5"/></button></div>)}<button disabled={!invitees.length || inviteBusy} onClick={sendInvitations} className="w-full rounded-lg border border-[#c5aa66]/50 px-3 py-2.5 text-xs font-semibold text-[#e5d29b] disabled:opacity-40"><Send className="mr-2 inline h-4 w-4"/>{inviteBusy ? "Envoi…" : "Inviter par e-mail"}</button></div>}
        </div> : <div className="space-y-3">
          <div className="flex items-center justify-between"><span className="text-xs text-white/60">Participants</span><span className="text-sm font-semibold">{participants.length + 1}</span></div>
          <div className="flex flex-wrap gap-1.5">{participants.map(p=><span key={p.id} className="rounded-full bg-white/10 px-2.5 py-1.5 text-xs">{p.name}</span>)}</div>
          <div className="flex gap-2"><input value={inviteDraft} onChange={e=>setInviteDraft(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addInvitee()} placeholder="Adresse e-mail à inviter" className="h-10 min-w-0 flex-1 rounded-lg border border-white/15 bg-white/5 px-3 text-xs text-white outline-none"/><button onClick={addInvitee} className="rounded-lg bg-white/10 px-3"><Plus className="h-4 w-4"/></button></div>
          {invitees.map(mail=><div key={mail} className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-2 text-xs">{mail}<button onClick={()=>setInvitees(list=>list.filter(x=>x!==mail))}><X className="h-3.5 w-3.5"/></button></div>)}
          <button disabled={!invitees.length || inviteBusy} onClick={sendInvitations} className="w-full rounded-lg bg-[#c5aa66] px-3 py-2.5 text-xs font-semibold text-[#17251c] disabled:opacity-40"><Send className="mr-2 inline h-4 w-4"/>{inviteBusy ? "Envoi…" : "Envoyer les invitations"}</button>
          <button onClick={copyLink} className="w-full rounded-lg border border-white/15 px-3 py-2.5 text-xs"><Copy className="mr-2 inline h-4 w-4"/>Copier le lien</button>
        </div>}
        {notice && <p role="status" className="rounded-lg bg-white/10 p-2.5 text-xs text-white/80">{notice}</p>}
        <div className="border-t border-white/10 pt-3">
          <div className="mb-2 flex items-center justify-between gap-2"><h2 className="text-xs font-semibold text-white/80">Réunions enregistrées</h2><div className="flex items-center gap-2"><span className="text-[10px] text-white/40">{savedRooms.length}</span><button type="button" onClick={()=>void refreshSavedRooms()} disabled={roomsLoading} className="rounded-md border border-white/10 px-2 py-1 text-[10px] text-white/65 hover:bg-white/10 disabled:opacity-40">{roomsLoading ? "Actualisation…" : "Actualiser"}</button></div></div>
          <div className="max-h-52 space-y-1.5 overflow-y-auto">{roomsLoading ? <p className="text-[11px] text-white/40">Chargement des réunions…</p> : roomsError ? <div className="rounded-lg border border-rose-300/20 bg-rose-400/10 p-2.5"><p role="alert" className="text-[11px] leading-relaxed text-rose-100">{roomsError}</p>{/session LT Mail n'est plus valide|Connectez-vous à LT Mail/i.test(roomsError) && <a href="/mail" className="mt-2 inline-flex rounded-md bg-[#c5aa66] px-2.5 py-1.5 text-[10px] font-bold text-[#17251c]">Se reconnecter à LT Mail</a>}<button type="button" onClick={()=>void refreshSavedRooms()} className="mt-2 ml-2 rounded-md bg-white/10 px-2.5 py-1.5 text-[10px] font-semibold text-white">Réessayer</button></div> : savedRooms.length ? savedRooms.map((item)=><button key={item.id} onClick={()=>{setRoom(item.room_code);setMeetingTitle(item.title);history.replaceState({}, "", "/reunion?room="+item.room_code);}} className="w-full rounded-lg border border-white/10 bg-white/[.04] p-2.5 text-left transition hover:-translate-y-0.5 hover:border-[#c5aa66]/50 hover:bg-white/[.08]"><span className="block truncate text-xs font-semibold">{item.title}</span><span className="mt-1 block text-[10px] text-white/45">{item.room_code} · {(item.meeting_participants||[]).length} participant(s)</span>{(item.meeting_participants||[]).length>0&&<span className="mt-1 block truncate text-[10px] text-[#d9bf78]/75">{(item.meeting_participants||[]).map((p)=>p.email+" · "+(p.invitation_status==="sent"?"envoyée":p.invitation_status==="accepted"?"acceptée":"en attente")).join(" · ")}</span>}</button>) : <p className="text-[11px] text-white/40">Aucune réunion enregistrée.</p>}</div>
        </div>
        <div className="flex items-center gap-2 border-t border-white/10 pt-3 text-[11px] text-white/45"><Link2 className="h-3.5 w-3.5"/> Accès par lien, sans compte externe</div>
      </aside>
      <section className="min-h-[65vh] overflow-hidden rounded-2xl border border-white/10 bg-[#111d16]">
        {joined ? <div className="grid h-full min-h-[65vh] grid-cols-1 gap-2 p-2 sm:grid-cols-2 xl:grid-cols-3">
          <div className="relative min-h-[240px] overflow-hidden rounded-xl bg-[#26372c]"><video ref={localVideo} autoPlay muted playsInline className="h-full min-h-[240px] w-full object-cover"/><span className="absolute bottom-3 left-3 rounded-lg bg-black/45 px-2.5 py-1.5 text-xs">Vous · {name}</span></div>
          {participants.map(p=><RemoteVideo key={p.id} peer={p}/>)}
        </div> : <div className="flex min-h-[65vh] flex-col items-center justify-center gap-4 text-center"><div className="grid h-20 w-20 place-items-center rounded-3xl bg-[#c5aa66]/15 text-[#c5aa66]"><Video className="h-9 w-9"/></div><p className="text-xl font-semibold">Votre espace de réunion</p><p className="text-sm text-white/45">LT GROUP</p></div>}
        {joined && <div className="sticky bottom-0 flex flex-wrap items-center justify-center gap-2 border-t border-white/10 bg-[#17251c] p-3">
          <button onClick={()=>toggleTrack("audio")} className="rounded-xl bg-white/10 p-3" title="Micro">{muted?<MicOff/>:<Mic/>}</button>
          <button onClick={()=>toggleTrack("video")} className="rounded-xl bg-white/10 p-3" title="Caméra">{cameraOff?<VideoOff/>:<Camera/>}</button>
          <button onClick={shareScreen} className={"rounded-xl p-3 "+(sharing?"bg-[#c5aa66] text-[#17251c]":"bg-white/10")} title="Partager l'écran"><MonitorUp/></button>
          <button onClick={()=>setChatOpen(v=>!v)} className="rounded-xl bg-white/10 p-3" title="Discussion"><Users/></button>
          <button onClick={leave} className="rounded-xl bg-rose-600 p-3" title="Quitter"><PhoneOff/></button>
        </div>}
        {joined && chatOpen && <div className="border-t border-white/10 p-3"><div className="mb-2 max-h-36 space-y-1 overflow-y-auto">{chat.map((m,i)=><p key={i} className="text-xs"><b>{m.name} :</b> {m.text}</p>)}</div><div className="flex gap-2"><input value={chatText} onChange={e=>setChatText(e.target.value)} onKeyDown={e=>e.key==="Enter"&&void sendChat()} placeholder="Votre message…" className="h-10 min-w-0 flex-1 rounded-lg border border-white/15 bg-white/5 px-3 text-xs text-white"/><button onClick={()=>void sendChat()} className="rounded-lg bg-[#c5aa66] px-3 text-[#17251c]"><Send className="h-4 w-4"/></button></div></div>}
      </section>
    </div>
  </main></CommShell>;
}

function RemoteVideo({ peer }: { peer: Peer }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (ref.current && peer.stream) ref.current.srcObject = peer.stream; }, [peer.stream]);
  return <div className="relative min-h-[240px] overflow-hidden rounded-xl bg-[#26372c]"><video ref={ref} autoPlay playsInline className="h-full min-h-[240px] w-full object-cover"/><span className="absolute bottom-3 left-3 rounded-lg bg-black/45 px-2.5 py-1.5 text-xs">{peer.name}</span></div>;
}
