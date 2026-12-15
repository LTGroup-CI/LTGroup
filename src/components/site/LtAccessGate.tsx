import { useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, AtSign, Eye, EyeOff, LoaderCircle, ShieldCheck } from "lucide-react";
import { mailLogin } from "@/lib/mail.functions";

/** Carte de connexion commune aux modules internes (Agenda, Espace de travail, Drive, Visio). */
export function LtAccessGate({ title, description, icon, onConnected }: { title: string; description: string; icon: ReactNode; onConnected: (token: string, email: string) => void }) {
  const login = useServerFn(mailLogin);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await login({ data: { email, password } });
      try { localStorage.setItem("ltmail-session", JSON.stringify({ token: result.token, email: result.email })); } catch { /* stockage local indisponible */ }
      setPassword("");
      onConnected(result.token, result.email);
    } catch (cause) {
      setError(cause instanceof Error && cause.message.trim() ? cause.message : "Connexion impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  };

  const field = "h-12 w-full rounded-xl border border-[#9fb3a6] bg-white text-sm text-[#172c23] placeholder:text-slate-400 focus:border-[#173b2b] focus:outline-hidden focus:ring-3 focus:ring-[#d9bf78]/40";

  return (
    <main className="grid min-h-dvh place-items-center bg-[#0f2a1e] bg-[radial-gradient(circle_at_20%_10%,#24543b_0%,transparent_55%)] p-4">
      <section className="w-full max-w-md overflow-hidden rounded-3xl border border-[#d9bf78]/40 bg-white shadow-2xl shadow-black/40">
        <div className="flex items-center gap-3 bg-[#173b2b] px-6 py-5 text-white">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#d9bf78] text-[#173b2b]">{icon}</span>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#d9bf78]">LT GROUP · Espace privé</p>
            <h1 className="truncate text-xl font-semibold">{title}</h1>
          </div>
        </div>
        <form onSubmit={submit} className="space-y-4 p-6">
          <p className="text-sm text-slate-600">{description}</p>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">Adresse e-mail</span>
            <span className="relative block">
              <AtSign className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="prenom.nom@ltgroup-ci.com" className={field + " pl-10 pr-3"} />
            </span>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">Mot de passe</span>
            <span className="relative block">
              <input type={show ? "text" : "password"} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Votre mot de passe" className={field + " pl-4 pr-11"} />
              <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-500 hover:bg-slate-100">
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </span>
          </label>
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">{error}</p>}
          <button type="submit" disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#173b2b] text-sm font-semibold text-white transition hover:bg-[#24543b] disabled:opacity-60">
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <>Se connecter <ArrowRight className="h-4 w-4" /></>}
          </button>
          <p className="flex items-start gap-2 text-[11px] leading-5 text-slate-500"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#24543b]" />Mêmes identifiants que votre messagerie LT Mail. Une seule connexion ouvre Mail, Agenda, Visio, Espace de travail et Drive.</p>
        </form>
      </section>
    </main>
  );
}
