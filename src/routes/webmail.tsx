import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";

// Keep mail delivery on TPEcloud; this URL opens its cPanel Webmail service.
const TARGET = "https://mail.ltgroup-ci.com:2096";

export const Route = createFileRoute("/webmail")({
  component: WebmailRedirect,
});

function WebmailRedirect() {
  useEffect(() => {
    window.location.replace(TARGET);
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="text-center">
        <p className="text-sm text-muted-foreground">Redirection vers la messagerie LT GROUP…</p>
        <a className="mt-4 inline-block text-primary underline" href={TARGET}>
          Ouvrir directement le Webmail
        </a>
      </div>
    </main>
  );
}
