import { websiteRoute } from "@/server/route";
import { agentSettingsView, updateAgentSettings } from "@/server/agents";
import { canUpdateWebsite } from "@/server/auth";

export const GET = websiteRoute(async ({ website, user }) =>
  agentSettingsView(website.id, Boolean(user.id) && await canUpdateWebsite(user, website)), { share: false });

export const PUT = websiteRoute(async ({ website, body }) =>
  updateAgentSettings(website.id, await body()), { update: true });
