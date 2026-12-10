# LT GROUP — Repository guidance

This repository is maintained independently for LT GROUP by Inocent KOFFI.

## Rules
- Do not commit secrets, API keys, tokens, or `.env` files.
- Keep server credentials server-side only.
- Preserve the TanStack Start architecture and Vercel compatibility.
- Validate security-sensitive changes against Supabase RLS and server-side authorization.

- Build config uses @lovable.dev/vite-tanstack-config (nitro preset "vercel" only when VERCEL is set) — Lovable publishing requires output in dist/.
- Detail routes use the `name_.$slug.tsx` form so they are not nested inside the list page (which has no Outlet) — otherwise clicks change the URL but show the list.
- Public content queries in src/lib/site-data.ts fall back to src/content/snapshot.json and media is served from public/media; keeps the site up when Supabase is unavailable or over quota.
- README.md section "Refonte architecture" is the shared task list: tick items there when done and never redo a ticked item — lets any agent resume the redesign.
- /cpanel and /webmail are server redirects to the TPCloud host (diablo.hostns.io). `/mail` is the integrated LT Mail application in `src/routes/mail.tsx`; do not replace it with a redirect. `/workspace` and `/drive` are integrated LT GROUP modules.
