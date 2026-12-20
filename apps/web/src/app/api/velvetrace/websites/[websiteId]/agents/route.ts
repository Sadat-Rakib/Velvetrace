import { websiteRoute } from "@/server/route";
import { agentReport } from "@/server/agents";

export const GET = websiteRoute(async ({ website, query }) => agentReport(website.id, query));
