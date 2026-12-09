import heroConseil from "@/assets/hero-conseil.jpg";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { serviceFor } from "@/content/services";
import { PageHero, SiteLayout } from "@/components/site/SiteLayout";
import { formatDateFr, newsListQuery } from "@/lib/site-data";
import { MediaPreview } from "@/components/site/MediaPreview";

const title = "Actualités BTP, foncier & immobilier en Côte d’Ivoire | LT GROUP";
const description =
  "Suivez les actualités, chantiers, projets et annonces de LIGHT TERRA GROUP SARL à Abidjan et en Côte d’Ivoire.";

export const Route = createFileRoute("/actualites")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://ltgroup-ci.com/actualites" },
      { property: "og:image", content: "https://ltgroup-ci.com/media/og-light-terra.jpg" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: "https://ltgroup-ci.com/media/og-light-terra.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: `https://ltgroup-ci.com${"/actualites"}` }],
  }),
  component: Page,
});

function Page() {
  const { data: news, isLoading, error, refetch, isError } = useQuery(newsListQuery);
  const list = news ?? [];

  return (
    <SiteLayout>
      <PageHero eyebrow="Actualités" title="La vie du groupe" description={description} image={heroConseil} />
      <section className="mx-auto max-w-7xl px-5 py-7 lg:px-8">
        {isLoading ? <p className="text-muted-foreground">Chargement…</p> : null}
        {isError ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-5 text-sm">
            <p className="font-semibold">Impossible de charger les actualités depuis la base de données.</p>
            <p className="mt-2 text-muted-foreground">{error instanceof Error ? error.message : "Erreur de connexion à Supabase."}</p>
            <button type="button" onClick={() => void refetch()} className="mt-3 underline underline-offset-4">Réessayer</button>
          </div>
        ) : null}
        {!isLoading && !isError && list.length === 0 ? (
          <p className="text-muted-foreground">Aucune actualité publiée pour le moment.</p>
        ) : null}

        <div className="grid gap-4">
          {list.map((item) => {
            const mediaUrl = item.cover_image_url ?? item.image_url ?? item.video_url;
            return (
              <Link
                key={item.id} to="/actualites/$slug" params={{ slug: item.slug }}
                className="group grid gap-0 overflow-hidden rounded-xl border border-border/80 bg-card shadow-soft transition duration-500 hover:-translate-y-1 hover:border-gold/40 hover:shadow-elevated md:grid-cols-[minmax(220px,0.62fr)_1.38fr]"
              >
                {mediaUrl ? (
                  <MediaPreview
                    url={mediaUrl}
                    alt={item.title}
                    poster={item.video_poster_url}
                    className="h-full min-h-40 w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex min-h-40 items-end bg-ink-gradient p-4"><span className="text-xs font-semibold uppercase tracking-[0.22em] text-gold/80">LIGHT TERRA GROUP · ACTUALITÉ</span></div>
                )}
                <div className="min-w-0 p-4 sm:p-5">
                  {serviceFor(item.title, item.excerpt) ? <p className="eyebrow mb-2">{serviceFor(item.title, item.excerpt)!.n} · {serviceFor(item.title, item.excerpt)!.title}</p> : null}
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                    {formatDateFr(item.published_at ?? item.created_at)}
                    {` — Par ${item.author || "LT GROUP"} · Éditeur : LIGHT TERRA GROUP SARL`}
                  </p>
                  <h2 className="mt-2 text-xl transition-colors group-hover:text-gold-deep">{item.title}</h2>
                  <p className="mt-2 text-sm text-justify leading-snug text-muted-foreground line-clamp-3">{item.excerpt}</p>
                  <span className="mt-3 inline-flex text-sm font-semibold underline underline-offset-4">Lire l’actualité →</span>
                </div>
              </Link>
            );
          })}       </div>
      </section>
    </SiteLayout>
  );
}