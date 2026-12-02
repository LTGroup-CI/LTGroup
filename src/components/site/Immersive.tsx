import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";

import { projectsQuery } from "@/lib/site-data";
import { WHATSAPP_NUMBERS } from "@/lib/media";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Compte de 0 jusqu'au nombre quand le bloc devient visible (ex. « 10 », « 100 % »). */
export function CountUp({ value, duration = 1600 }: { value: string; duration?: number }) {
  const match = value.match(/^(\d+)(.*)$/);
  const target = match ? Number(match[1]) : 0;
  const suffix = match ? match[2] : "";
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(target);

  useEffect(() => {
    if (!match || reduced() || !ref.current) return;
    setN(0);
    let raf = 0;
    const obs = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      obs.disconnect();
      const start = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - start) / duration);
        setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    obs.observe(ref.current);
    return () => { obs.disconnect(); cancelAnimationFrame(raf); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  if (!match) return <>{value}</>;
  return <span ref={ref} className="tabular-nums">{n}{suffix}</span>;
}

/** Effet de profondeur : l'image de fond glisse plus lentement que la page. */
export function Parallax({ children, speed = 0.3, className = "" }: { children: ReactNode; speed?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reduced()) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const parent = el.parentElement?.getBoundingClientRect();
      if (!parent || parent.bottom < 0) return;
      el.style.transform = `translate3d(0, ${(-parent.top * speed).toFixed(1)}px, 0)`;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, [speed]);
  return <div ref={ref} className={"absolute inset-x-0 -top-[12%] h-[124%] will-change-transform " + className}>{children}</div>;
}

/** Frise de projets qui défile à l'horizontale (pause au survol). */
export function ProjectsMarquee() {
  const { data } = useQuery(projectsQuery);
  const items = (data ?? []).filter((p) => p.cover_image_url || p.image_url);
  if (items.length < 2) return null;
  const loop = [...items, ...items, ...(items.length < 4 ? items : [])];
  return (
    <section className="overflow-hidden border-y border-border/70 bg-secondary py-12 lg:py-16" aria-label="Nos projets">
      <div className="mx-auto mb-8 flex max-w-7xl items-end justify-between gap-4 px-5 lg:px-8">
        <div>
          <p className="eyebrow">Sur le terrain</p>
          <h2 className="mt-2 text-2xl lg:text-3xl">Nos projets en images</h2>
        </div>
        <Link to="/projets" className="shrink-0 text-sm font-semibold text-gold-deep underline-offset-4 hover:underline">Tous les projets →</Link>
      </div>
      <div className="marquee-track flex w-max gap-5 px-5">
        {loop.map((p, i) => (
          <Link key={p.id + "-" + i} to="/projets/$slug" params={{ slug: p.slug }} aria-hidden={i >= items.length} tabIndex={i >= items.length ? -1 : 0}
            className="group relative block h-56 w-72 shrink-0 overflow-hidden rounded-xl shadow-soft sm:h-64 sm:w-96">
            <img src={p.cover_image_url || p.image_url || ""} alt={p.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5">
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-gold">{p.location ?? "Côte d'Ivoire"}</p>
              <p className="mt-1 font-display text-lg text-white">{p.title}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Bouton WhatsApp flottant, visible sur mobile, à gauche de Raï. */
export function WhatsAppFloat() {
  const w = WHATSAPP_NUMBERS[0];
  if (!w) return null;
  return (
    <a href={`https://wa.me/${w.link}`} target="_blank" rel="noreferrer noopener" aria-label="Écrire sur WhatsApp"
      className="fixed bottom-7 right-24 z-50 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-elevated transition hover:scale-105 lg:hidden">
      <MessageCircle className="h-6 w-6" />
    </a>
  );
}

/** Carte de localisation d'un projet (à partir du nom du lieu). */
export function LocationMap({ place }: { place: string }) {
  const q = encodeURIComponent(`${place}, Côte d'Ivoire`);
  return (
    <section className="mt-12">
      <p className="eyebrow">Localisation</p>
      <h2 className="mt-2 text-2xl">{place}</h2>
      <div className="mt-5 overflow-hidden rounded-xl border border-border shadow-soft">
        <iframe title={`Carte : ${place}`} src={`https://maps.google.com/maps?q=${q}&z=12&output=embed`} loading="lazy" className="h-[340px] w-full sm:h-[420px]" referrerPolicy="no-referrer-when-downgrade" />
      </div>
    </section>
  );
}
