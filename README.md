<p align="center">
  <img src="apps/web/src/app/icon.svg" alt="Pulse logo" width="84">
</p>

<h1 align="center">Pulse Analytics</h1>

<p align="center">
  Open-source web analytics that shows who visits your site, people and
  AI agents alike, on a server you own. No cookies, no stored IP addresses.
</p>

<p align="center">
  <a href="https://pulse-analytics-app.vercel.app">Website</a> ·
  <a href="https://pulse-analytics-app.vercel.app/demo">Live demo</a> ·
  <a href="https://pulse-analytics-app.vercel.app/signup">Free account</a>
</p>

---

## The problem

Google Analytics was built for people clicking around a website.

That is no longer the whole picture. People now ask ChatGPT, Claude,
Perplexity and Gemini to read docs, compare prices and fill carts for
them. Those agents fetch your pages, but most of them never run
JavaScript, so any analytics tool that lives in a script tag never sees
them. You can't tell which agents come by, what they read, where they
fail, or whether they ever finish what they came to do.

## What Pulse does

Pulse is a full web and product analytics tool you run yourself, with
one thing most tools don't have: a report on the AI agents that visit.

**AI agents report**

- Which AI agents visit, by name: ChatGPT, Claude, Perplexity, Gemini,
  Meta AI, Browser Use and more, kept apart from AI crawlers (GPTBot,
  ClaudeBot) and search engines
- The pages each agent opened, with status codes and response times
- Where agents get stuck: error responses, visits that end on a broken
  page, and pages an agent asks for again and again
- Task completion: pick the pages that mean "done", like a checkout or
  an install guide, and see how often each agent gets there
- A small server snippet for Next.js, Express or any server, so agents
  that never run JavaScript are counted too. People are filtered out
  on your server before anything is sent.

**Web analytics**

- Realtime visitors, pages, sources, countries and devices
- Goals, funnels, journeys, retention, cohorts and segments
- Heatmaps, session replay with masking, error tracking and Web Vitals
- Uptime monitoring with incidents and a public status page
- Bot detection, autocapture controls, feature flags, A/B experiments,
  groups, a report builder, data importers, notification rules and
  channel reporting, including AI referrals
- Custom dashboards, public share links, teams and roles
- SDKs for Node, Python, Ruby, Rust, Java, Swift, Kotlin, React Native
  and Flutter, an API with an OpenAPI spec, and an MCP server

**Privacy**

- No cookies. Repeat visits are recognised through a hashed visitor ID
  made from the website, IP address, browser and a salt that changes
  every month. The address itself is never stored.
- For signed-in users, `identify()` with your own user ID ties visits
  together across sessions and devices.
- Time on page counts visible time only, from a heartbeat every 15
  seconds and a final reading when the tab is hidden or closed. A browser
  that kills the tab outright can lose the last few seconds.

## Use it

### Hosted

Make a free account at
[pulse-analytics-app.vercel.app](https://pulse-analytics-app.vercel.app/signup),
add your site and paste the script tag it gives you.

### Self-host with Docker

```bash
git clone https://github.com/Sadat-Rakib/pulse-analytics
cd pulse-analytics
APP_SECRET=$(openssl rand -hex 32) docker compose up
```

Pulse starts on http://localhost:3000 with its own PostgreSQL. To load
the sample sites and the first accounts, run this once while it is up:

```bash
docker compose exec app npm run seed
```

Then sign in as `admin` with password `change-me-now`. You'll be asked
to pick a new password right away.

### From source

You need Node.js 20 or newer and a PostgreSQL database.

```bash
git clone https://github.com/Sadat-Rakib/pulse-analytics
cd pulse-analytics
npm install
cp .env.example apps/web/.env   # set DATABASE_URL and APP_SECRET
npm run db:migrate -- --name init
npm run seed
npm run dev
```

## Track a site

Add this to the `<head>` of your site. The add website dialog gives you
the snippet with your ID filled in.

```html
<script defer src="https://your-pulse-host/script.js" data-website-id="YOUR-WEBSITE-ID"></script>
```

Custom events and signed-in users:

```js
window.pulse.track("signup", { plan: "starter" });
window.pulse.identify("user-123", { plan: "starter" });
```

## Track AI agents

Open **AI agents** for your site in the dashboard. It shows a snippet with
your website ID filled in. For Express:

```js
import { pulseAgents } from "@pulse/express"; // sdks/frameworks/express

app.use(pulseAgents({
  baseUrl: "https://your-pulse-host",
  websiteId: "YOUR-WEBSITE-ID",
}));
```

Any other server can post to the collector directly:

```bash
curl -X POST https://your-pulse-host/api/agents/collect \
  -H "content-type: application/json" \
  -d '{"websiteId":"YOUR-WEBSITE-ID","hits":[{"path":"/pricing","status":200,"userAgent":"Mozilla/5.0 (compatible; ChatGPT-User/1.0)"}]}'
```

Each hit takes `path`, `status`, `userAgent`, and optionally `method`,
`ip`, `durationMs`, `referrer` and `at`. Requests whose user agent is not
an AI agent, AI crawler or search engine are ignored. You can make the
collector require a per-site key from the same screen.

## Deploy on Vercel

1. Import this repo in Vercel. The root `vercel.json` builds `apps/web`.
2. Add a PostgreSQL database (Neon works well) and set `DATABASE_URL`.
3. Set `APP_SECRET` to a long random value and `CRON_SECRET` to another.
4. Optional: `SIGNUP_ENABLED=1` to let anyone make an account,
   `LANDING_WEBSITE_ID` to have the landing page track itself,
   `DEMO_WEBSITE_IDS` and `DEMO_SHARE_SLUG` for a public demo.
5. Run `npx prisma migrate deploy` against the database once.

Vercel runs `/api/pulse/cron/run` once a day on the free plan. For
alerts and uptime checks more often than that, the included GitHub
Actions workflow can call it every 10 minutes: add `PULSE_URL` and
`CRON_SECRET` as repository secrets.

## Settings

| Variable | What it does |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string. Required. |
| `APP_SECRET` | Signs sign-in tokens and salts visitor IDs. Required, 32+ characters. |
| `SIGNUP_ENABLED` | `1` lets anyone create an account. Off by default. |
| `CRON_SECRET` | Lets a scheduler call `/api/pulse/cron/run`. |
| `LANDING_WEBSITE_ID` | A site on this server that the landing page reports to. |
| `DEMO_WEBSITE_IDS` | Sites whose dates move forward daily so the demo stays current. |
| `DEMO_SHARE_SLUG` | The share link `/demo` opens. Defaults to `live-demo`. |
| `SEED_LOCK_ACCOUNTS` | When seeding a public server, gives the sample accounts random passwords. |
| `TRUSTED_PROXIES` | `true` behind a proxy that sets forwarded address and country headers. |
| `MCP_ENABLED` | `1` serves the MCP tools at `/mcp`. |

## How it is put together

- `apps/web`: the Next.js app, API routes, tracker scripts, database
  schema and the landing page (sources in `apps/web/landing`)
- `packages/ui`: design tokens and shared components
- `packages/api-client`: typed API client
- `packages/mcp`: read-only MCP tools
- `sdks/`: client libraries, see [docs/sdks.md](docs/sdks.md)

PostgreSQL stores everything. Reports are computed in SQL, and a
scheduler runs alerts, digests, uptime checks and retention cleanup.

## License

MIT. See [LICENSE](LICENSE).
