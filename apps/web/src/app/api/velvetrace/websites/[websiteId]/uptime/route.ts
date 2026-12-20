import { z } from "zod";
import { prisma } from "@/server/db";
import { websiteRoute } from "@/server/route";
import { badRequest } from "@/server/errors";
import { getWebsiteForUser } from "@/server/auth";
import { assertUrlShape, audit, probeMonitor, uptimeState } from "@/server/pulse";

// Any member of the website can read uptime. The alert webhook address is
// only shown to people who can change the monitor.
export const GET = websiteRoute(async ({ websiteId, user }) => {
  const state = await uptimeState(websiteId);
  const canUpdate = Boolean(await getWebsiteForUser(user, websiteId, true));
  if (canUpdate || !state.monitor) return state;
  return { ...state, monitor: { ...state.monitor, notifyWebhookUrl: null } };
}, { share: false });

export const PUT = websiteRoute(async ({ websiteId, body, user }) => {
  const parsed = z.object({
    url: z.string().trim().min(1).max(500),
    intervalMinutes: z.number().int().min(1).max(1440),
    notifyWebhookUrl: z.string().trim().max(500).nullable().optional(),
    enabled: z.boolean().optional(),
    probeNow: z.boolean().optional(),
  }).safeParse(await body());
  if (!parsed.success) throw badRequest("Check the monitor URL and interval");
  assertUrlShape(parsed.data.url);
  if (parsed.data.notifyWebhookUrl) assertUrlShape(parsed.data.notifyWebhookUrl);
  const monitor = await prisma.pulseUptimeMonitor.upsert({
    where: { websiteId },
    create: {
      websiteId, url: parsed.data.url,
      intervalMinutes: parsed.data.intervalMinutes,
      notifyWebhookUrl: parsed.data.notifyWebhookUrl || null,
      enabled: parsed.data.enabled !== false,
    },
    update: {
      url: parsed.data.url,
      intervalMinutes: parsed.data.intervalMinutes,
      notifyWebhookUrl: parsed.data.notifyWebhookUrl || null,
      enabled: parsed.data.enabled !== false,
    },
  });
  await audit(user, "uptime.update", websiteId, { url: monitor.url, enabled: monitor.enabled });
  const probe = parsed.data.probeNow ? await probeMonitor(monitor) : null;
  return { ...(await uptimeState(websiteId)), probe };
}, { update: true });
