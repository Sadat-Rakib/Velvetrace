"use client";
import { useCallback, useEffect, useState } from "react";
import { Bot, Copy, KeyRound, Plus, Trash2 } from "lucide-react";
import { Button } from "@velvetrace/ui";
import { api, formatNumber } from "@/lib/api";
import { BarSeries, StatCells } from "@/components/AnalyticsControls";
import { LoadError } from "@/components/Reports";
import { fmtDate, Notice, PageHead, PeriodPicker } from "@/components/pulse-shared";

type Named = { name: string; label: string; count: number };
type Report = {
  days: number;
  sampled: boolean;
  totals: {
    hits: number; agents: number; visits: number; pages: number; errorRatePct: number;
    goalVisits: number; conversionPct: number; serverHits: number; trackerHits: number;
  };
  agents: {
    name: string; label: string; category: string; hits: number; visits: number; pages: number;
    errors: number; errorRatePct: number; goalVisits: number; conversionPct: number; lastSeen: string;
  }[];
  pages: { path: string; hits: number; errors: number; lastStatus: number; lastSeen: string; topAgents: Named[] }[];
  stuck: {
    errors: { path: string; status: number; hits: number; agents: string[] }[];
    deadEnds: { path: string; visits: number; agents: string[] }[];
    loops: { path: string; visits: number; agents: string[] }[];
  };
  goals: { name: string; path: string; visits: number; byAgent: Named[] }[];
  daily: { date: string; agents: number; crawlers: number; search: number }[];
  recent: { agent: string; label: string; category: string; method: string; path: string; status: number; durationMs: number | null; source: string; at: string }[];
  setup: { requiresKey: boolean };
};
type Settings = { goals: { name: string; path: string }[]; requiresKey: boolean; ingestKey: string | null };

const CATEGORY_LABEL: Record<string, string> = {
  "ai-agent": "AI agent", "ai-crawler": "AI crawler", "search-engine": "Search engine",
};
const FILTERS = [
  { value: "", label: "All" },
  { value: "ai-agent", label: "AI agents" },
  { value: "ai-crawler", label: "AI crawlers" },
  { value: "search-engine", label: "Search engines" },
];

function StatusPill({ status }: { status: number }) {
  const tone = status >= 500 ? "var(--danger, #c2410c)" : status >= 400 ? "#b45309" : "var(--muted)";
  return <span style={{ color: tone, fontVariantNumeric: "tabular-nums" }}>{status}</span>;
}

function Empty({ text }: { text: string }) {
  return <div className="empty">{text}</div>;
}

export function AgentsView({ websiteId, shared = false }: { websiteId: string; shared?: boolean }) {
  const [days, setDays] = useState("30");
  const [category, setCategory] = useState("");
  const [data, setData] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const q = new URLSearchParams({ days });
      if (category) q.set("category", category);
      setData(await api(`/api/velvetrace/websites/${websiteId}/agents?${q}`));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the AI agents report");
    }
  }, [websiteId, days, category]);
  useEffect(() => { load(); }, [load]);

  return (
    <>
      <PageHead title="AI agents"
        description="Which AI agents, AI crawlers and search engines reach this site, what they open, where they get stuck and whether they finish the tasks you care about."
        actions={<PeriodPicker value={days} onChange={setDays} />} />
      <div role="tablist" aria-label="Agent type" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {FILTERS.map((f) => (
          <button key={f.value || "all"} role="tab" aria-selected={category === f.value} type="button"
            className={`btn ${category === f.value ? "primary" : "outline"} sm`} onClick={() => setCategory(f.value)}>
            {f.label}
          </button>
        ))}
      </div>
      <LoadError error={error} onRetry={load} />
      {!data && !error && <div className="card empty">Loading the AI agents report</div>}
      {data && (
        <>
          <StatCells cells={[
            { label: "Agent requests", value: formatNumber(data.totals.hits) },
            { label: "Agents seen", value: formatNumber(data.totals.agents) },
            { label: "Agent visits", value: formatNumber(data.totals.visits) },
            { label: "Error rate", value: `${data.totals.errorRatePct}%` },
            { label: "Task completion", value: `${data.totals.conversionPct}%`, hint: `${formatNumber(data.totals.goalVisits)} visits reached a goal` },
          ]} />
          <section className="card" aria-label="Agent requests per day" style={{ marginBottom: 16 }}>
            <BarSeries label="Agent requests per day"
              data={data.daily.map((d) => ({ x: d.date, value: d.agents + d.crawlers + d.search }))} />
          </section>

          <section className="card" aria-label="Agents" style={{ marginBottom: 16 }}>
            <h2 style={{ fontSize: 16, marginTop: 0 }}>Which agents visit</h2>
            {data.agents.length ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Agent</th><th>Type</th><th className="num">Requests</th><th className="num">Visits</th>
                      <th className="num">Pages</th><th className="num">Errors</th><th className="num">Reached a goal</th><th>Last seen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.agents.map((a) => (
                      <tr key={a.name}>
                        <td><strong>{a.label}</strong><div className="muted small">{a.name}</div></td>
                        <td>{CATEGORY_LABEL[a.category] || a.category}</td>
                        <td className="num">{formatNumber(a.hits)}</td>
                        <td className="num">{formatNumber(a.visits)}</td>
                        <td className="num">{formatNumber(a.pages)}</td>
                        <td className="num">{formatNumber(a.errors)} <span className="muted small">({a.errorRatePct}%)</span></td>
                        <td className="num">{formatNumber(a.goalVisits)} <span className="muted small">({a.conversionPct}%)</span></td>
                        <td>{fmtDate(a.lastSeen)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <Empty text={shared ? "No agent traffic in this period." : "No agent traffic in this period yet. Add the server snippet below to start seeing it."} />}
          </section>

          <div className="grid-2" style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", marginBottom: 16 }}>
            <section className="card" aria-label="Where agents get stuck">
              <h2 style={{ fontSize: 16, marginTop: 0 }}>Where agents get stuck</h2>
              <p className="muted small" style={{ marginTop: 0 }}>Error responses, visits that ended on an error, and pages an agent asked for three or more times in one visit.</p>
              {data.stuck.errors.length || data.stuck.deadEnds.length || data.stuck.loops.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Page</th><th>Problem</th><th className="num">Count</th><th>Agents</th></tr></thead>
                    <tbody>
                      {data.stuck.deadEnds.slice(0, 8).map((d) => (
                        <tr key={`dead-${d.path}`}><td>{d.path}</td><td>Visit ended here on an error</td>
                          <td className="num">{formatNumber(d.visits)}</td><td>{d.agents.join(", ")}</td></tr>
                      ))}
                      {data.stuck.errors.slice(0, 8).map((e) => (
                        <tr key={`err-${e.path}-${e.status}`}><td>{e.path}</td><td>Returned <StatusPill status={e.status} /></td>
                          <td className="num">{formatNumber(e.hits)}</td><td>{e.agents.join(", ")}</td></tr>
                      ))}
                      {data.stuck.loops.slice(0, 8).map((l) => (
                        <tr key={`loop-${l.path}`}><td>{l.path}</td><td>Asked for again and again</td>
                          <td className="num">{formatNumber(l.visits)}</td><td>{l.agents.join(", ")}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <Empty text="No errors, dead ends or repeat loops in this period." />}
            </section>
            <section className="card" aria-label="Task completion">
              <h2 style={{ fontSize: 16, marginTop: 0 }}>Tasks agents finish</h2>
              <p className="muted small" style={{ marginTop: 0 }}>A visit counts as finished when it reaches one of these pages without an error.</p>
              {data.goals.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Goal</th><th className="num">Visits</th><th>Top agents</th></tr></thead>
                    <tbody>
                      {data.goals.map((g) => (
                        <tr key={g.path}>
                          <td><strong>{g.name}</strong><div className="muted small">{g.path}</div></td>
                          <td className="num">{formatNumber(g.visits)}</td>
                          <td>{g.byAgent.length ? g.byAgent.map((a) => `${a.label} (${a.count})`).join(", ") : "None yet"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <Empty text={shared ? "No goals set for agents." : "Add a goal below, such as /signup/done or /checkout/thanks."} />}
            </section>
          </div>

          <section className="card" aria-label="Pages agents open" style={{ marginBottom: 16 }}>
            <h2 style={{ fontSize: 16, marginTop: 0 }}>Pages agents open</h2>
            {data.pages.length ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Page</th><th className="num">Requests</th><th className="num">Errors</th><th>Last status</th><th>Top agents</th></tr></thead>
                  <tbody>
                    {data.pages.slice(0, 20).map((p) => (
                      <tr key={p.path}>
                        <td>{p.path}</td>
                        <td className="num">{formatNumber(p.hits)}</td>
                        <td className="num">{formatNumber(p.errors)}</td>
                        <td><StatusPill status={p.lastStatus} /></td>
                        <td>{p.topAgents.map((a) => `${a.label} (${a.count})`).join(", ")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <Empty text="No pages in this period." />}
          </section>

          <section className="card" aria-label="Recent agent requests" style={{ marginBottom: 16 }}>
            <h2 style={{ fontSize: 16, marginTop: 0 }}>Latest requests</h2>
            {data.recent.length ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>When</th><th>Agent</th><th>Request</th><th>Status</th><th className="num">Time</th><th>Source</th></tr></thead>
                  <tbody>
                    {data.recent.map((r, i) => (
                      <tr key={`${r.at}-${i}`}>
                        <td>{fmtDate(r.at)}</td>
                        <td>{r.label}</td>
                        <td><span className="muted small">{r.method}</span> {r.path}</td>
                        <td><StatusPill status={r.status} /></td>
                        <td className="num">{r.durationMs === null ? "" : `${r.durationMs} ms`}</td>
                        <td>{r.source === "server" ? "Server" : "Tracker"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <Empty text="Nothing yet." />}
            {data.sampled && <p className="muted small">This period has more than 50,000 requests, so the tables use the newest 50,000.</p>}
          </section>

          {!shared && <AgentSetup websiteId={websiteId} onSaved={load} />}
        </>
      )}
    </>
  );
}

function snippets(origin: string, websiteId: string, key: string | null) {
  const keyHeader = key ? `, "x-velvetrace-agent-key": "${key}"` : "";
  return {
    next: `// middleware.ts (Next.js). Reports AI agent requests to Velvetrace.
import { NextResponse, type NextRequest, type NextFetchEvent } from "next/server";

const AGENTS = /gptbot|chatgpt-user|oai-searchbot|claude|anthropic|perplexity|gemini|google-extended|googlebot|bingbot|meta-external|ccbot|bytespider|amazonbot|applebot|duckassist|mistral|browser-use|firecrawl|jina/i;

export function middleware(req: NextRequest, event: NextFetchEvent) {
  const ua = req.headers.get("user-agent") || "";
  if (AGENTS.test(ua)) {
    event.waitUntil(fetch("${origin}/api/agents/collect", {
      method: "POST",
      headers: { "content-type": "application/json"${keyHeader} },
      body: JSON.stringify({
        websiteId: "${websiteId}",
        hits: [{ path: req.nextUrl.pathname, method: req.method, status: 200, userAgent: ua,
          ip: req.headers.get("x-forwarded-for")?.split(",")[0] }],
      }),
    }).catch(() => {}));
  }
  return NextResponse.next();
}`,
    express: `// Express. Reports AI agent requests with their real status code.
const AGENTS = /gptbot|chatgpt-user|oai-searchbot|claude|anthropic|perplexity|gemini|google-extended|googlebot|bingbot|meta-external|ccbot|bytespider|amazonbot|applebot|duckassist|mistral|browser-use|firecrawl|jina/i;

app.use((req, res, next) => {
  const ua = req.get("user-agent") || "";
  if (!AGENTS.test(ua)) return next();
  const started = Date.now();
  res.on("finish", () => {
    fetch("${origin}/api/agents/collect", {
      method: "POST",
      headers: { "content-type": "application/json"${keyHeader} },
      body: JSON.stringify({
        websiteId: "${websiteId}",
        hits: [{ path: req.path, method: req.method, status: res.statusCode,
          userAgent: ua, ip: req.ip, durationMs: Date.now() - started }],
      }),
    }).catch(() => {});
  });
  next();
});`,
    curl: `curl -X POST ${origin}/api/agents/collect \\
  -H "content-type: application/json"${key ? ` \\\n  -H "x-velvetrace-agent-key: ${key}"` : ""} \\
  -d '{"websiteId":"${websiteId}","hits":[{"path":"/pricing","status":200,"userAgent":"Mozilla/5.0 (compatible; ChatGPT-User/1.0)"}]}'`,
  };
}

function AgentSetup({ websiteId, onSaved }: { websiteId: string; onSaved: () => void }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [goals, setGoals] = useState<{ name: string; path: string }[]>([]);
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<"next" | "express" | "curl">("next");
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    setOrigin(window.location.origin);
    api<Settings>(`/api/velvetrace/websites/${websiteId}/agents/settings`).then((s) => {
      setSettings(s); setGoals(s.goals);
    }).catch(() => undefined);
  }, [websiteId]);
  const save = async (body: Record<string, unknown>, done: string) => {
    try {
      const next = await api<Settings>(`/api/velvetrace/websites/${websiteId}/agents/settings`, {
        method: "PUT", body: JSON.stringify(body),
      });
      setSettings(next); setGoals(next.goals); setNotice(done); onSaved();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not save");
    }
  };
  if (!settings) return null;
  const canEdit = settings.ingestKey !== null || !settings.requiresKey;
  const code = snippets(origin, websiteId, settings.ingestKey)[tab];
  return (
    <>
      <section className="card" aria-label="Agent goals" style={{ marginBottom: 16 }}>
        <h2 style={{ fontSize: 16, marginTop: 0 }}>Goals for agents</h2>
        <p className="muted small" style={{ marginTop: 0 }}>
          Pages that mean an agent finished the job, like a booking confirmation or a docs page you want quoted.
          Use a path, a prefix, or a pattern with * such as /docs/*.
        </p>
        {goals.map((g, i) => (
          <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
            <input className="input" aria-label="Goal name" placeholder="Name" value={g.name} style={{ flex: "1 1 160px" }}
              onChange={(e) => setGoals(goals.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            <input className="input" aria-label="Goal path" placeholder="/checkout/thanks" value={g.path} style={{ flex: "2 1 220px" }}
              onChange={(e) => setGoals(goals.map((x, j) => (j === i ? { ...x, path: e.target.value } : x)))} />
            <Button variant="quiet" size="sm" aria-label="Remove goal" onClick={() => setGoals(goals.filter((_, j) => j !== i))}>
              <Trash2 size={15} />
            </Button>
          </div>
        ))}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button variant="outline" size="sm" onClick={() => setGoals([...goals, { name: "", path: "" }])} disabled={goals.length >= 20}>
            <Plus size={15} /> Add goal
          </Button>
          <Button variant="primary" size="sm" disabled={!canEdit}
            onClick={() => save({ goals: goals.filter((g) => g.path.trim()) }, "Goals saved")}>
            Save goals
          </Button>
        </div>
        <Notice text={notice} />
      </section>

      <section className="card" aria-label="Agent snippet" style={{ marginBottom: 16 }}>
        <h2 style={{ fontSize: 16, marginTop: 0 }}><Bot size={16} style={{ verticalAlign: "-2px" }} /> Send agent requests from your server</h2>
        <p className="muted small" style={{ marginTop: 0 }}>
          Most AI agents fetch pages without running JavaScript, so the script tag never sees them.
          Add this to your server and Velvetrace gets each agent request with its real status code.
          Requests from people are skipped before they leave your server, and addresses are only used to group a visit, never stored.
        </p>
        <div role="tablist" aria-label="Snippet language" style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          {(["next", "express", "curl"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t}
              className={`btn ${tab === t ? "primary" : "outline"} sm`} onClick={() => setTab(t)}>
              {t === "next" ? "Next.js" : t === "express" ? "Express" : "Any server (curl)"}
            </button>
          ))}
        </div>
        <pre className="small" style={{ background: "var(--sunken)", borderRadius: 12, padding: 12, overflowX: "auto", margin: "0 0 10px" }}>
          <code>{code}</code>
        </pre>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <Button variant="outline" size="sm" onClick={() => { navigator.clipboard?.writeText(code); setNotice("Snippet copied"); }}>
            <Copy size={15} /> Copy
          </Button>
          {canEdit && (
            <Button variant="outline" size="sm" onClick={() => save({ key: "rotate" }, "New key made. Update your snippet with it.")}>
              <KeyRound size={15} /> {settings.requiresKey ? "Make a new key" : "Require a key"}
            </Button>
          )}
          {canEdit && settings.requiresKey && (
            <Button variant="quiet" size="sm" onClick={() => save({ key: "clear" }, "Key removed. Any server can send agent requests again.")}>
              Stop requiring a key
            </Button>
          )}
          <span className="muted small">
            {settings.requiresKey ? "Requests without this site's key are refused." : "Any server that knows the website ID can send requests. Require a key to lock that down."}
          </span>
        </div>
      </section>
    </>
  );
}
