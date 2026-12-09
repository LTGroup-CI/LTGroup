import { createFileRoute } from "@tanstack/react-router";

// Shortcut for the team: ltgroup-ci.com/mail opens the TPCloud mail login.
const TARGET = "https://diablo.hostns.io:2096";

export const Route = createFileRoute("/mail")({
  server: {
    handlers: {
      GET: () => new Response(null, { status: 302, headers: { Location: TARGET, "Cache-Control": "no-store" } }),
    },
  },
  beforeLoad: () => {
    if (typeof window !== "undefined") window.location.replace(TARGET);
  },
});
