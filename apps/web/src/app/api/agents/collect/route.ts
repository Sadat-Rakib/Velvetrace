import { NextResponse } from "next/server";
import { collectAgentHits, type IncomingHit } from "@/server/agents";
import { errorResponse, readJson } from "@/server/errors";
import { clientIp, geoHeaders } from "@/server/ingestion";

// Server-to-server endpoint for the agent snippet. Body:
// { "websiteId": "...", "hits": [{ "path": "/pricing", "status": 200,
//   "userAgent": "...", "ip": "...", "method": "GET", "durationMs": 31 }] }
// A single hit may also be sent at the top level.
export async function POST(req: Request) {
  try {
    const body = (await readJson(req)) as Record<string, unknown>;
    const hits = Array.isArray(body.hits) ? body.hits as IncomingHit[] : [body as IncomingHit];
    const result = await collectAgentHits({
      websiteId: String(body.websiteId || body.website || ""),
      key: req.headers.get("x-velvetrace-agent-key"),
      hits,
      source: "server",
      fallbackIp: clientIp(req),
      fallbackUa: "",
      fallbackCountry: geoHeaders(req).country,
    });
    return NextResponse.json(result, { status: 202 });
  } catch (error) {
    return errorResponse(error);
  }
}
