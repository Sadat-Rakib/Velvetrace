import { NextResponse } from "next/server";
import { errorResponse } from "@/server/errors";
import { assertCronCaller, runDueSchedulerJobs } from "@/server/pulse";
import { refreshDemoData } from "@/server/demo";

export const maxDuration = 60;

// Runs every scheduler job that is due, then brings the public demo's
// dates up to today. Vercel cron calls this with GET and a bearer
// secret; other schedulers can POST with x-cron-secret.
async function run(req: Request) {
  try {
    await assertCronCaller(req);
    const jobs = await runDueSchedulerJobs("cron");
    const demo = await refreshDemoData().catch((error) => ({ error: String(error) }));
    return NextResponse.json({ ok: true, jobs, demo });
  } catch (error) { return errorResponse(error); }
}

export const GET = run;
export const POST = run;
