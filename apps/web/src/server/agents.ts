// AI agents report: which AI agents and crawlers reach a site, what
// they open, where they hit errors or go round in circles, and whether
// they reach the pages the owner counts as a finished task.
//
// Hits come from two places. A small server-side snippet on the site
// posts the requests it sees (most agents never run JavaScript, so this
// is the main source). The browser tracker adds the few agents that do
// run it. Addresses are never stored; a daily salted hash groups one
// agent's requests into visits.

import { createHash, randomBytes, randomUUID } from "crypto";
import { prisma } from "./db";
import { AI_AGENTS, AI_CRAWLERS, SEARCH_ENGINES, matchPathPattern } from "./bots";
import { badRequest, forbidden, notFound } from "./errors";

export type AgentCategory = "ai-agent" | "ai-crawler" | "search-engine";

export type AgentIdentity = {
  name: string;
  label: string;
  vendor: string;
  category: AgentCategory;
};

// Friendly names for the user agent tokens in bots.ts. Anything not
// listed falls back to the token itself.
const LABELS: Record<string, [string, string]> = {
  "chatgpt-user": ["ChatGPT", "OpenAI"],
  "openai-agent": ["OpenAI agent", "OpenAI"],
  "oai-searchbot": ["OpenAI search", "OpenAI"],
  gptbot: ["GPTBot", "OpenAI"],
  "claude-user": ["Claude", "Anthropic"],
  "claude-web": ["Claude web", "Anthropic"],
  claudebot: ["ClaudeBot", "Anthropic"],
  "anthropic-ai": ["Anthropic crawler", "Anthropic"],
  "perplexity-user": ["Perplexity", "Perplexity"],
  perplexitybot: ["PerplexityBot", "Perplexity"],
  "gemini-deep-research": ["Gemini Deep Research", "Google"],
  "google-agent": ["Google agent", "Google"],
  "google-extended": ["Google-Extended", "Google"],
  "meta-ai": ["Meta AI", "Meta"],
  "meta-externalagent": ["Meta crawler", "Meta"],
  "meta-externalfetcher": ["Meta fetcher", "Meta"],
  "browser-use": ["Browser Use", "Browser Use"],
  "genspark-agent": ["Genspark", "Genspark"],
  "felo-agent": ["Felo", "Felo"],
  andibot: ["Andi", "Andi"],
  kagibot: ["Kagi", "Kagi"],
  phindbot: ["Phind", "Phind"],
  "you-agent": ["You.com", "You.com"],
  "mistralai-user": ["Mistral Le Chat", "Mistral"],
  "applebot-extended": ["Applebot-Extended", "Apple"],
  ccbot: ["Common Crawl", "Common Crawl"],
  bytespider: ["Bytespider", "ByteDance"],
  amazonbot: ["Amazonbot", "Amazon"],
  "cohere-ai": ["Cohere", "Cohere"],
  duckassistbot: ["DuckAssist", "DuckDuckGo"],
  firecrawl: ["Firecrawl", "Firecrawl"],
  jinaai: ["Jina Reader", "Jina AI"],
  googlebot: ["Googlebot", "Google"],
  bingbot: ["Bingbot", "Microsoft"],
  duckduckbot: ["DuckDuckBot", "DuckDuckGo"],
  applebot: ["Applebot", "Apple"],
  yandexbot: ["YandexBot", "Yandex"],
  baiduspider: ["Baiduspider", "Baidu"],
};

// Order matters: an agent token such as "claude-user" also contains
// shorter crawler tokens in some user agents, so agents are checked
// first, then crawlers, then search engines.
export function identifyAgent(userAgent: string | null | undefined): AgentIdentity | null {
  const ua = (userAgent || "").toLowerCase();
  if (!ua) return null;
  const lists: [AgentCategory, string[]][] = [
    ["ai-agent", AI_AGENTS],
    ["ai-crawler", AI_CRAWLERS],
    ["search-engine", SEARCH_ENGINES],
  ];
  for (const [category, names] of lists) {
    // Longest token first, so "applebot-extended" wins over "applebot".
    const hit = [...names].sort((a, b) => b.length - a.length).find((name) => ua.includes(name));
    if (hit) {
      const [label, vendor] = LABELS[hit] || [hit, "Other"];
      return { name: hit, label, vendor, category };
    }
  }
  return null;
}

export function agentLabel(name: string) {
  return (LABELS[name] || [name, "Other"])[0];
}

function visitorKey(websiteId: string, ip: string, ua: string, at: Date) {
  const day = at.toISOString().slice(0, 10);
  const salt = process.env.APP_SECRET || "pulse-development-secret";
  return createHash("sha256").update(`${salt}|${websiteId}|${ip}|${ua}|${day}`).digest("hex").slice(0, 24);
}

export type IncomingHit = {
  path?: unknown;
  method?: unknown;
  status?: unknown;
  userAgent?: unknown;
  ip?: unknown;
  durationMs?: unknown;
  referrer?: unknown;
  at?: unknown;
  country?: unknown;
};

const MAX_HITS_PER_REQUEST = 100;
const MAX_HITS_PER_SITE_PER_MINUTE = 1200;
const siteRate = new Map<string, { count: number; resetAt: number }>();

function underSiteRate(websiteId: string, n: number) {
  const now = Date.now();
  const entry = siteRate.get(websiteId);
  if (!entry || entry.resetAt < now) {
    siteRate.set(websiteId, { count: n, resetAt: now + 60_000 });
    return n <= MAX_HITS_PER_SITE_PER_MINUTE;
  }
  entry.count += n;
  return entry.count <= MAX_HITS_PER_SITE_PER_MINUTE;
}

function cleanPath(raw: unknown) {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  let path = text;
  try {
    // Full URLs are accepted; only the path is kept. Query strings are
    // dropped because they can carry personal data.
    if (/^https?:\/\//i.test(text)) path = new URL(text).pathname;
  } catch { return null; }
  path = path.split("?")[0].split("#")[0];
  if (!path.startsWith("/")) path = `/${path}`;
  return path.slice(0, 500);
}

function cleanReferrer(raw: unknown) {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    return `${url.hostname}${url.pathname}`.slice(0, 300);
  } catch {
    return null;
  }
}

function cleanTime(raw: unknown) {
  const now = Date.now();
  if (raw === undefined || raw === null || raw === "") return new Date(now);
  const value = typeof raw === "number" ? raw : Date.parse(String(raw));
  // Late batches are fine for ten minutes. Anything else is stamped now.
  if (!Number.isFinite(value) || value > now + 60_000 || value < now - 10 * 60_000) return new Date(now);
  return new Date(value);
}

export async function agentSetting(websiteId: string) {
  return prisma.pulseAgentSetting.findUnique({ where: { websiteId } });
}

export function goalsOf(setting: { goals: unknown } | null): { name: string; path: string }[] {
  const raw = Array.isArray(setting?.goals) ? setting!.goals as unknown[] : [];
  return raw.flatMap((g) => {
    const row = g as Record<string, unknown>;
    const path = String(row?.path || "").trim();
    if (!path) return [];
    return [{ name: String(row.name || path).slice(0, 80), path: path.slice(0, 200) }];
  }).slice(0, 20);
}

// Records the agent requests in a batch. Requests from people, or from
// bots that are not AI agents, crawlers or search engines, are counted
// as ignored and never stored.
export async function collectAgentHits(input: {
  websiteId: string;
  key: string | null;
  hits: IncomingHit[];
  source: "server" | "tracker";
  fallbackIp: string;
  fallbackUa: string;
  fallbackCountry?: string | null;
}) {
  if (!input.websiteId) throw badRequest("Missing website id");
  if (!Array.isArray(input.hits) || !input.hits.length) throw badRequest("Send at least one hit");
  if (input.hits.length > MAX_HITS_PER_REQUEST) throw badRequest(`Send at most ${MAX_HITS_PER_REQUEST} hits per request`);
  const website = await prisma.website.findFirst({ where: { id: input.websiteId, deletedAt: null }, select: { id: true } });
  if (!website) throw notFound("Website not found");
  const setting = await agentSetting(website.id);
  if (setting?.ingestKey && input.source === "server" && input.key !== setting.ingestKey) {
    throw forbidden("This site requires its agent key");
  }
  const rows = [];
  let ignored = 0;
  for (const hit of input.hits) {
    const ua = String(hit.userAgent ?? input.fallbackUa ?? "").slice(0, 500);
    const who = identifyAgent(ua);
    const path = cleanPath(hit.path);
    if (!who || !path) { ignored += 1; continue; }
    const at = cleanTime(hit.at);
    const status = Number(hit.status ?? 200);
    const duration = Number(hit.durationMs);
    const method = String(hit.method || "GET").toUpperCase().slice(0, 10);
    const ip = String(hit.ip || input.fallbackIp || "").slice(0, 100);
    const country = String(hit.country || input.fallbackCountry || "").toUpperCase();
    rows.push({
      id: randomUUID(),
      websiteId: website.id,
      agent: who.name,
      category: who.category,
      source: input.source,
      method: /^[A-Z]+$/.test(method) ? method : "GET",
      path,
      status: Number.isInteger(status) && status >= 100 && status <= 599 ? status : 200,
      durationMs: Number.isFinite(duration) && duration >= 0 ? Math.min(Math.round(duration), 600_000) : null,
      referrer: cleanReferrer(hit.referrer),
      userAgent: ua,
      visitorKey: visitorKey(website.id, ip, ua, at),
      country: /^[A-Z]{2}$/.test(country) ? country : null,
      createdAt: at,
    });
  }
  if (rows.length && !underSiteRate(website.id, rows.length)) {
    return { accepted: 0, ignored, dropped: rows.length };
  }
  if (rows.length) await prisma.pulseAgentHit.createMany({ data: rows });
  return { accepted: rows.length, ignored, dropped: 0 };
}

type HitRow = {
  agent: string; category: string; path: string; status: number;
  visitorKey: string; createdAt: Date; source: string; method: string;
  durationMs: number | null; referrer: string | null;
};

const VISIT_GAP_MS = 30 * 60 * 1000;

type Visit = {
  agent: string; category: string; key: string;
  hits: HitRow[];
};

function splitVisits(rows: HitRow[]): Visit[] {
  const byKey = new Map<string, HitRow[]>();
  for (const row of rows) {
    const k = `${row.agent}|${row.visitorKey}`;
    const list = byKey.get(k);
    if (list) list.push(row); else byKey.set(k, [row]);
  }
  const visits: Visit[] = [];
  for (const [k, list] of byKey) {
    list.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    let current: Visit | null = null;
    let last = 0;
    for (const row of list) {
      const t = row.createdAt.getTime();
      if (!current || t - last > VISIT_GAP_MS) {
        current = { agent: row.agent, category: row.category, key: k, hits: [] };
        visits.push(current);
      }
      current.hits.push(row);
      last = t;
    }
  }
  return visits;
}

const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);

export async function agentReport(websiteId: string, query: URLSearchParams) {
  const days = Math.min(Math.max(Number(query.get("days")) || 30, 1), 365);
  const categoryFilter = query.get("category");
  const since = new Date(Date.now() - days * 86400000);
  const where = {
    websiteId, createdAt: { gte: since },
    ...(categoryFilter && ["ai-agent", "ai-crawler", "search-engine"].includes(categoryFilter)
      ? { category: categoryFilter } : {}),
  };
  const [rows, total, setting] = await Promise.all([
    prisma.pulseAgentHit.findMany({
      where, orderBy: { createdAt: "desc" }, take: 50_000,
      select: {
        agent: true, category: true, path: true, status: true, visitorKey: true,
        createdAt: true, source: true, method: true, durationMs: true, referrer: true,
      },
    }),
    prisma.pulseAgentHit.count({ where }),
    agentSetting(websiteId),
  ]);
  const goals = goalsOf(setting);
  const visits = splitVisits(rows);
  const reached = (visit: Visit) => goals.filter((g) => visit.hits.some((h) => h.status < 400 && matchPathPattern(g.path, h.path)));

  // Per agent.
  type AgentAgg = {
    name: string; label: string; category: string; hits: number; visits: number;
    pages: Set<string>; errors: number; goalVisits: number; lastSeen: Date;
  };
  const agents = new Map<string, AgentAgg>();
  for (const row of rows) {
    let a = agents.get(row.agent);
    if (!a) {
      a = { name: row.agent, label: agentLabel(row.agent), category: row.category, hits: 0, visits: 0,
        pages: new Set(), errors: 0, goalVisits: 0, lastSeen: row.createdAt };
      agents.set(row.agent, a);
    }
    a.hits += 1;
    a.pages.add(row.path);
    if (row.status >= 400) a.errors += 1;
    if (row.createdAt > a.lastSeen) a.lastSeen = row.createdAt;
  }
  let goalVisitsTotal = 0;
  const goalCounts = new Map<string, Map<string, number>>();
  for (const visit of visits) {
    const a = agents.get(visit.agent)!;
    a.visits += 1;
    const hitGoals = reached(visit);
    if (hitGoals.length) { a.goalVisits += 1; goalVisitsTotal += 1; }
    for (const g of hitGoals) {
      const m = goalCounts.get(g.path) || new Map<string, number>();
      m.set(visit.agent, (m.get(visit.agent) || 0) + 1);
      goalCounts.set(g.path, m);
    }
  }

  // Pages.
  type PageAgg = { path: string; hits: number; errors: number; agents: Map<string, number>; lastStatus: number; last: Date };
  const pages = new Map<string, PageAgg>();
  for (const row of rows) {
    let p = pages.get(row.path);
    if (!p) { p = { path: row.path, hits: 0, errors: 0, agents: new Map(), lastStatus: row.status, last: row.createdAt }; pages.set(row.path, p); }
    p.hits += 1;
    if (row.status >= 400) p.errors += 1;
    p.agents.set(row.agent, (p.agents.get(row.agent) || 0) + 1);
    if (row.createdAt > p.last) { p.last = row.createdAt; p.lastStatus = row.status; }
  }

  // Where agents get stuck: error responses, visits that ended on an
  // error, and pages an agent requested three or more times in one visit.
  const errorPaths = new Map<string, { path: string; status: number; hits: number; agents: Set<string> }>();
  for (const row of rows) {
    if (row.status < 400) continue;
    const k = `${row.path}|${row.status}`;
    const e = errorPaths.get(k) || { path: row.path, status: row.status, hits: 0, agents: new Set<string>() };
    e.hits += 1; e.agents.add(row.agent);
    errorPaths.set(k, e);
  }
  const deadEnds = new Map<string, { path: string; visits: number; agents: Set<string> }>();
  const loops = new Map<string, { path: string; visits: number; agents: Set<string> }>();
  for (const visit of visits) {
    const lastHit = visit.hits[visit.hits.length - 1];
    if (lastHit.status >= 400 && !reached(visit).length) {
      const d = deadEnds.get(lastHit.path) || { path: lastHit.path, visits: 0, agents: new Set<string>() };
      d.visits += 1; d.agents.add(visit.agent);
      deadEnds.set(lastHit.path, d);
    }
    const counts = new Map<string, number>();
    for (const h of visit.hits) counts.set(h.path, (counts.get(h.path) || 0) + 1);
    for (const [path, n] of counts) {
      if (n < 3) continue;
      const l = loops.get(path) || { path, visits: 0, agents: new Set<string>() };
      l.visits += 1; l.agents.add(visit.agent);
      loops.set(path, l);
    }
  }

  // Daily series.
  const daily = new Map<string, { date: string; agents: number; crawlers: number; search: number }>();
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    daily.set(date, { date, agents: 0, crawlers: 0, search: 0 });
  }
  for (const row of rows) {
    const d = daily.get(row.createdAt.toISOString().slice(0, 10));
    if (!d) continue;
    if (row.category === "ai-agent") d.agents += 1;
    else if (row.category === "ai-crawler") d.crawlers += 1;
    else d.search += 1;
  }

  const errorsTotal = rows.filter((r) => r.status >= 400).length;
  const top = (m: Map<string, number>, n = 3) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
    .map(([name, count]) => ({ name, label: agentLabel(name), count }));

  return {
    days,
    sampled: total > rows.length,
    totals: {
      hits: total,
      agents: agents.size,
      visits: visits.length,
      pages: pages.size,
      errorRatePct: pct(errorsTotal, rows.length),
      goalVisits: goalVisitsTotal,
      conversionPct: pct(goalVisitsTotal, visits.length),
      serverHits: rows.filter((r) => r.source === "server").length,
      trackerHits: rows.filter((r) => r.source === "tracker").length,
    },
    agents: [...agents.values()].sort((a, b) => b.hits - a.hits).map((a) => ({
      name: a.name, label: a.label, category: a.category, hits: a.hits, visits: a.visits,
      pages: a.pages.size, errors: a.errors, errorRatePct: pct(a.errors, a.hits),
      goalVisits: a.goalVisits, conversionPct: pct(a.goalVisits, a.visits),
      lastSeen: a.lastSeen.toISOString(),
    })),
    pages: [...pages.values()].sort((a, b) => b.hits - a.hits).slice(0, 50).map((p) => ({
      path: p.path, hits: p.hits, errors: p.errors, lastStatus: p.lastStatus,
      lastSeen: p.last.toISOString(), topAgents: top(p.agents),
    })),
    stuck: {
      errors: [...errorPaths.values()].sort((a, b) => b.hits - a.hits).slice(0, 25)
        .map((e) => ({ path: e.path, status: e.status, hits: e.hits, agents: [...e.agents].map(agentLabel) })),
      deadEnds: [...deadEnds.values()].sort((a, b) => b.visits - a.visits).slice(0, 25)
        .map((d) => ({ path: d.path, visits: d.visits, agents: [...d.agents].map(agentLabel) })),
      loops: [...loops.values()].sort((a, b) => b.visits - a.visits).slice(0, 25)
        .map((l) => ({ path: l.path, visits: l.visits, agents: [...l.agents].map(agentLabel) })),
    },
    goals: goals.map((g) => {
      const m = goalCounts.get(g.path) || new Map<string, number>();
      return {
        name: g.name, path: g.path,
        visits: [...m.values()].reduce((s, n) => s + n, 0),
        byAgent: top(m, 6),
      };
    }),
    daily: [...daily.values()],
    recent: rows.slice(0, 40).map((r) => ({
      agent: r.agent, label: agentLabel(r.agent), category: r.category, method: r.method,
      path: r.path, status: r.status, durationMs: r.durationMs, source: r.source,
      at: r.createdAt.toISOString(),
    })),
    setup: { requiresKey: Boolean(setting?.ingestKey) },
  };
}

export async function agentSettingsView(websiteId: string, canSeeKey: boolean) {
  const setting = await agentSetting(websiteId);
  return {
    goals: goalsOf(setting),
    requiresKey: Boolean(setting?.ingestKey),
    ingestKey: canSeeKey ? setting?.ingestKey || null : null,
  };
}

export async function updateAgentSettings(websiteId: string, body: Record<string, unknown>) {
  const current = await agentSetting(websiteId);
  let goals = goalsOf(current);
  if (body.goals !== undefined) {
    if (!Array.isArray(body.goals)) throw badRequest("Goals must be a list");
    goals = goalsOf({ goals: body.goals });
  }
  let ingestKey = current?.ingestKey ?? null;
  if (body.key === "rotate") ingestKey = `pak_${randomBytes(18).toString("base64url")}`;
  if (body.key === "clear") ingestKey = null;
  await prisma.pulseAgentSetting.upsert({
    where: { websiteId },
    create: { websiteId, goals: goals as object, ingestKey },
    update: { goals: goals as object, ingestKey },
  });
  return agentSettingsView(websiteId, true);
}
