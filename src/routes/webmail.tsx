import { createFileRoute } from "@tanstack/react-router";

// Shortcut for the team: ltgroup-ci.com/webmail opens the TPCloud webmail login.
const TARGET = "https://diablo.hostns.io:2096";

export const Route = createFileRoute("/webmail")({
  server: {
    handlers: {
      GET: () => new Response(null, { status: 302, headers: { Location: TARGET, "Cache-Control": "no-store" } }),
    },
  },
  beforeLoad: () => {
    if (typeof window !== "undefined") window.location.replace(TARGET);
  },
});
