<p align="center">
  <img src="apps/web/src/app/icon.svg" alt="Velvetrace logo" width="84">
</p>

<h1 align="center">Velvetrace</h1>

<p align="center">
  Open-source web analytics that shows who visits your site, people and
  AI agents alike, on a server you own. No cookies, no stored IP addresses.
</p>

<p align="center">
  <a href="https://velvetrace.vercel.app">Website</a> ·
  <a href="#use-it">Quick start</a> ·
  <a href="#track-ai-agents">AI agents</a> ·
  <a href="#use-the-api">API</a> ·
  <a href="docs/sdks.md">SDKs</a>
</p>

---

## Contents

- [The problem](#the-problem)
- [What Velvetrace does](#what-velvetrace-does)
- [Use it](#use-it)
- [Self-hosting guide](#self-hosting-guide)
- [Track a site](#track-a-site)
- [Track AI agents](#track-ai-agents)
- [SDKs](#sdks)
- [Use the API](#use-the-api)
- [MCP server](#mcp-server)
- [Settings](#settings)
- [How it is put together](#how-it-is-put-together)
- [Develop and test](#develop-and-test)
- [License](#license)

## The problem

Google Analytics was built for people clicking around a website.

That is no longer the whole picture. People now ask ChatGPT, Claude,
Perplexity and Gemini to read docs, compare prices and fill carts for
them. Those agents fetch your pages, but most of them never run
JavaScript, so any analytics tool that lives in a script tag never sees
them. You can't tell which agents come by, what they read, where they
fail, or whether they ever finish what they came to do.

Most analytics tools also send your visitors' data to someone else's
servers and need a cookie banner to do it.

## What Velvetrace does

Velvetrace is a full web and product analytics tool you run yourself, with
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
- Custom dashboards, public share links, teams and roles, two-factor
  sign-in, Google sign-in and SSO (OIDC and SAML)
- Scheduled email digests, alerts, webhooks and exports to S3 and BigQuery
- SDKs for Node, Python, Ruby, Rust, Java, Swift, Kotlin, React Native
  and Flutter, a REST API with an OpenAPI spec, and an MCP server

**Privacy**

- No cookies. Repeat visits are recognised through a hashed visitor ID
  made from the website, IP address, browser and a salt that changes
  every month. The address itself is never stored.
- For signed-in users, `identify()` with your own user ID ties visits
  together across sessions and devices.
- Time on page counts visible time only, from a heartbeat every 15
  seconds and a final reading when the tab is hidden or closed. A browser
  that kills the tab outright can lose the last few seconds.
- Your data stays in your own PostgreSQL database.

## Use it

### Quick start with Docker

You need Docker with Compose.

```bash
git clone https://github.com/Sadat-Rakib/velvetrace
cd velvetrace
APP_SECRET=$(openssl rand -hex 32) docker compose up --build
```

Velvetrace starts on http://localhost:3000 with its own PostgreSQL and
applies its database migrations on boot. Open it and create the first
account: on a fresh install the first account becomes the admin, and
sign-up closes after that.

### From source

You need Node.js 20 or newer and a PostgreSQL database.

```bash
git clone https://github.com/Sadat-Rakib/velvetrace
cd velvetrace
npm install
cp .env.example apps/web/.env   # set DATABASE_URL and APP_SECRET
npm run db:deploy               # create the tables
npm run dev                     # http://localhost:3000
```

To explore with sample data instead of an empty install, run
`npm run seed`. It adds sample websites with traffic and two accounts:
`demo` / `demo-password`, and `admin` / `change-me-now` (you'll be asked
to pick a new password at first sign-in).

## Self-hosting guide

### 1. Pick where it runs

Any machine that runs Docker works: a small VPS, a home server or a
cloud VM. Velvetrace is one Node.js app plus PostgreSQL, and
`docker-compose.yml` starts both.

### 2. Set the secrets

Make a `.env` file next to `docker-compose.yml`:

```bash
APP_SECRET=<output of: openssl rand -hex 32>
POSTGRES_PASSWORD=<another long random value>
CRON_SECRET=<a third random value, optional>
```

Docker Compose reads it automatically. `APP_SECRET` signs sign-in tokens
and salts visitor IDs, so keep it secret and don't change it once you
have data.

### 3. Start it

```bash
docker compose up -d --build
```

The app listens on port 3000. Set `PORT` in `.env` to use another port.

### 4. Put it on a domain with HTTPS

Point a domain such as `analytics.example.com` at the server and put a
reverse proxy in front of port 3000. With Caddy, which gets the
certificate for you, the whole config is:

```
analytics.example.com {
  reverse_proxy localhost:3000
}
```

Behind a proxy, set `TRUSTED_PROXIES=true` so Velvetrace reads the real
visitor address and country from the forwarded headers.

### 5. Create the admin account

Open the domain. A fresh install sends you to sign-up, and the first
account you create is the admin. To let other people make their own
accounts later, set `SIGNUP_ENABLED=1`. Otherwise add them from
**Admin** or invite them to a team.

### 6. Keep it running

- **Upgrades:** `git pull && docker compose up -d --build`. Migrations
  run on start.
- **Backups:** everything lives in PostgreSQL. A nightly
  `docker compose exec db pg_dump -U velvetrace velvetrace > backup.sql`
  is enough.
- **Scheduled jobs:** alerts, digests, uptime checks, exports and
  retention cleanup run inside the app. On a platform that sleeps between
  requests, call `/api/velvetrace/cron/run` with
  `Authorization: Bearer $CRON_SECRET` every few minutes.

### Run the app on Vercel

1. Import this repo in Vercel with `apps/web` as the root directory.
   `apps/web/vercel.json` installs and builds from the repo root.
2. Add a PostgreSQL database (Neon or Supabase work) and set
   `DATABASE_URL`.
3. Set `APP_SECRET` to a long random value and `CRON_SECRET` to another.
4. Run `npm run db:deploy` against the database once.

Vercel runs `/api/velvetrace/cron/run` once a day on the free plan. For
alerts and uptime checks more often than that, the included GitHub
Actions workflow can call it every 10 minutes: add `VELVETRACE_URL` as a
repository variable and `CRON_SECRET` as a repository secret.

## Track a site

Sign in, add a website, and copy the snippet it gives you into the
`<head>` of your site:

```html
<script defer src="https://analytics.example.com/script.js" data-website-id="YOUR-WEBSITE-ID"></script>
```

Pageviews, time on page and outbound links are tracked automatically.
Custom events and signed-in users:

```js
window.velvetrace.track("signup", { plan: "starter" });
window.velvetrace.identify("user-123", { plan: "starter" });
```

Or tag elements with no code:

```html
<button data-velvetrace-event="upgrade" data-velvetrace-event-plan="pro">Upgrade</button>
```

Optional scripts from the same server add more:

- `/velvetrace-vitals.js` for Web Vitals
- `/velvetrace-ab.js` for A/B experiments
- `/recorder.js` for session replay and heatmaps, with masking

The **Install** panel checks that the tag is on your page, and also gives
you a Google Tag Manager version.

## Track AI agents

Most AI agents never run JavaScript, so the script tag can't see them.
Velvetrace catches the ones that do through the tag, and the rest through
a few lines on your server.

Open **AI agents** for your site in the dashboard. It shows the snippet
with your website ID filled in.

**Express**

```js
import { velvetraceAgents } from "@velvetrace/express"; // sdks/frameworks/express

app.use(velvetraceAgents({
  baseUrl: "https://analytics.example.com",
  websiteId: "YOUR-WEBSITE-ID",
}));
```

**Next.js** (`middleware.ts`): the dashboard gives you a ready-made
middleware that reports agent requests after the response is sent.

**Any other server** can post to the collector directly:

```bash
curl -X POST https://analytics.example.com/api/agents/collect \
  -H "content-type: application/json" \
  -d '{"websiteId":"YOUR-WEBSITE-ID","hits":[{"path":"/pricing","status":200,"userAgent":"Mozilla/5.0 (compatible; ChatGPT-User/1.0)"}]}'
```

Each hit takes `path`, `status`, `userAgent`, and optionally `method`,
`ip`, `durationMs`, `referrer` and `at`. Up to 100 hits go in one request.
Requests whose user agent is not an AI agent, AI crawler or search engine
are ignored, and query strings are dropped. From the same screen you can
make the collector require a per-site key, sent as `x-velvetrace-agent-key`,
and set the pages that count as a finished task.

## SDKs

Server, mobile and framework SDKs send to the same API as the script tag,
so their events land in the same reports.

| Stack | Folder |
| --- | --- |
| Node | `sdks/node` |
| Python | `sdks/python` |
| Ruby | `sdks/ruby` |
| Rust | `sdks/rust` |
| Java | `sdks/java` |
| Kotlin | `sdks/kotlin` |
| Swift | `sdks/swift` |
| React Native | `sdks/react-native` |
| Flutter | `sdks/flutter` |
| Next.js, Nuxt, Astro, Remix, Express | `sdks/frameworks/*` |

The SDKs are not on package registries yet, so install them from this
repo (for Node, `npm install ./sdks/node`). Node example:

```js
import { Velvetrace } from "@velvetrace/node";

const velvetrace = new Velvetrace({
  websiteId: "YOUR-WEBSITE-ID",
  baseUrl: "https://analytics.example.com",
});

velvetrace.pageview({ url: "https://shop.example.com/pricing", title: "Pricing" });
velvetrace.track("signup", { plan: "pro" });
velvetrace.identify("user-123", { plan: "pro" });
await velvetrace.flush();
```

Python:

```python
from velvetrace import Velvetrace

velvetrace = Velvetrace(website_id="YOUR-WEBSITE-ID", base_url="https://analytics.example.com")
velvetrace.track("signup", {"plan": "pro"})
velvetrace.flush()
```

Every SDK takes the same options. See [docs/sdks.md](docs/sdks.md) and
the README in each folder.

## Use the API

Everything the dashboard does goes through a REST API.

1. Create a key under **Settings > API keys**. Keys start with
   `velvetrace_` and can be read-only or full access.
2. Send it as a bearer token, or in the `x-velvetrace-api-key` header.

```bash
curl https://analytics.example.com/api/websites \
  -H "authorization: Bearer velvetrace_your_key"

curl "https://analytics.example.com/api/websites/YOUR-WEBSITE-ID/stats?period=7d" \
  -H "authorization: Bearer velvetrace_your_key"

curl "https://analytics.example.com/api/velvetrace/websites/YOUR-WEBSITE-ID/agents" \
  -H "authorization: Bearer velvetrace_your_key"
```

The full list of operations is at `/api-docs` on your server, and the
OpenAPI spec is at `/api/openapi`. A typed TypeScript client lives in
`packages/api-client`.

## MCP server

Velvetrace ships an MCP server, so Claude, Cursor or any MCP client can
answer questions about your analytics. Every tool is read-only.

Set `MCP_ENABLED=1` on the server to serve it over HTTP at `/mcp`, or
run it locally over stdio:

```bash
npm run build --workspace=@velvetrace/mcp
```

```json
{
  "mcpServers": {
    "velvetrace": {
      "command": "node",
      "args": ["/path/to/velvetrace/packages/mcp/dist/esm/bin.js"],
      "env": {
        "VELVETRACE_URL": "https://analytics.example.com",
        "VELVETRACE_API_KEY": "velvetrace_your_key"
      }
    }
  }
}
```

More in [packages/mcp/README.md](packages/mcp/README.md).

## Settings

| Variable | What it does |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string. Required. |
| `APP_SECRET` | Signs sign-in tokens and salts visitor IDs. Required, 32+ characters. |
| `PORT` | Port to listen on. Default `3000`. |
| `SIGNUP_ENABLED` | `1` lets anyone create an account. Off by default; a fresh install still lets the first person create the admin account. |
| `TRUSTED_PROXIES` | `true` behind a proxy that sets forwarded address and country headers. |
| `CRON_SECRET` | Lets a scheduler call `/api/velvetrace/cron/run`. |
| `DISABLE_SCHEDULER_LOOP` | Turns off the built-in scheduler when an outside cron calls the endpoint instead. |
| `MCP_ENABLED` | `1` serves the MCP tools at `/mcp`. |
| `SALT_ROTATION` | How often the visitor ID salt changes. Default `month`. |
| `DISABLE_LOGIN` | Turns off sign-in and sign-up on this server. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in and Search Console import. See [docs/google-and-sso.md](docs/google-and-sso.md). |
| `DEMO_WEBSITE_IDS` | Sites whose dates move forward daily so a demo stays current. |
| `SEED_LOCK_ACCOUNTS` | When seeding a public server, gives the sample accounts random passwords. |

[.env.example](.env.example) lists every option.

## How it is put together

- `apps/web`: the Next.js app, API routes, tracker scripts and database
  schema (Prisma)
- `packages/ui`: design tokens and shared components
- `packages/api-client`: typed API client
- `packages/mcp`: read-only MCP tools
- `sdks/`: client libraries
- `site/`: the static landing page at velvetrace.vercel.app
  (`node site/build.mjs` rebuilds `site/index.html` from `site/src`)

PostgreSQL stores everything. Reports are computed in SQL, and a
scheduler inside the app runs alerts, digests, uptime checks, exports and
retention cleanup.

## Develop and test

```bash
npm install
npm run db:deploy && npm run seed
npm run dev
```

Checks:

```bash
cd apps/web && npx tsc --noEmit        # types
npm run build                          # production build
cd sdks && npm test                    # JavaScript SDKs
cd packages/api-client && npm test     # API client
cd packages/mcp && npm test            # MCP server
```

The API suites in `apps/web/tests` run against a started, seeded server:
`VELVETRACE_BASE=http://localhost:3000 node apps/web/tests/api-wave7.mjs`.
Their headers say which settings each one needs.

## License

MIT. See [LICENSE](LICENSE).
