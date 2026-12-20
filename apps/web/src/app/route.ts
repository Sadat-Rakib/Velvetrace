import { NextResponse } from "next/server";
import { LANDING_HTML } from "@/server/landing-html";
import { SESSION_COOKIE } from "@/server/auth";
import { recordOwnAgentHit } from "@/server/self-agents";

export const dynamic = "force-dynamic";

// Signed-in people go straight to their sites. Everyone else gets the
// landing page. When LANDING_WEBSITE_ID names a site on this server,
// the page tracks itself with the normal script tag, and AI agents that
// fetch it are recorded from here, the same way the server snippet does.
export async function GET(req: Request) {
  const cookie = req.headers.get("cookie") || "";
  if (cookie.split(/;\s*/).some((c) => c.startsWith(`${SESSION_COOKIE}=`) && c.length > SESSION_COOKIE.length + 1)) {
    return NextResponse.redirect(new URL("/websites", req.url), 307);
  }
  const siteId = process.env.LANDING_WEBSITE_ID || "";
  const tracker = /^[0-9a-f-]{36}$/i.test(siteId)
    ? `<script defer src="/script.js" data-website-id="${siteId}"></script>`
    : "";
  await recordOwnAgentHit(req, "/", 200);
  return new NextResponse(LANDING_HTML.replace("<!--PULSE_TRACKER-->", tracker), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
