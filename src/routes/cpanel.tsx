import { createFileRoute } from "@tanstack/react-router";

// Shortcut for the team: ltgroup-ci.com/cpanel opens the TPCloud cpanel login.
const TARGET = "https://diablo.hostns.io:2083";

export const Route = createFileRoute("/cpanel")({
  server: {
    handlers: {
      GET: () => new Response(null, { status: 302, headers: { Location: TARGET, "Cache-Control": "no-store" } }),
    },
  },
  beforeLoad: () => {
    if (typeof window !== "undefined") window.location.replace(TARGET);
  },
});
