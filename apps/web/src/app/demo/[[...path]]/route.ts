import { NextResponse } from "next/server";
import { recordOwnAgentHit } from "@/server/self-agents";

// /demo and /demo/<section> open the public read-only demo share.
export async function GET(req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await ctx.params;
  const slug = (process.env.DEMO_SHARE_SLUG || "live-demo").replace(/[^a-z0-9-]/gi, "");
  const section = path.filter((p) => /^[a-z-]+$/.test(p)).slice(0, 1).join("/");
  await recordOwnAgentHit(req, `/demo${section ? `/${section}` : ""}`, 307);
  return NextResponse.redirect(new URL(`/share/${slug}${section ? `/${section}` : ""}`, req.url), 307);
}
