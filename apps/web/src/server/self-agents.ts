// The hosted Pulse site watches its own AI agent traffic. Pages it
// serves call this, and agent requests land in the site named by
// LANDING_WEBSITE_ID, exactly as the public server snippet would send them.
import { collectAgentHits, identifyAgent } from "./agents";
import { clientIp, geoHeaders } from "./ingestion";

export async function recordOwnAgentHit(req: Request, path: string, status: number) {
  const websiteId = process.env.LANDING_WEBSITE_ID || "";
  if (!/^[0-9a-f-]{36}$/i.test(websiteId)) return;
  const ua = req.headers.get("user-agent") || "";
  if (!identifyAgent(ua)) return;
  await collectAgentHits({
    websiteId, key: null, source: "server",
    fallbackIp: clientIp(req), fallbackUa: ua, fallbackCountry: geoHeaders(req).country,
    hits: [{ path, status, userAgent: ua, method: req.method }],
  }).catch(() => undefined);
}
