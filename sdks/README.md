# Velvetrace SDKs

Client libraries for sending pageviews, events, identities, groups,
revenue and AI generations to a Velvetrace instance, and for evaluating
flags and experiments. Every SDK talks to the same ingestion API, queues
calls, sends them in batches with retries and a timeout, supports
opt-out, and uses no cookies.

The packages live in this repo and are not published to package
registries yet. Each folder has its own README with install and usage
for that language.

## Languages

| Folder | Package | Runtime |
| --- | --- | --- |
| `node/` | `@velvetrace/node` | Node 18+, no dependencies |
| `python/` | `velvetrace` | Python 3.9+, standard library only |
| `ruby/` | `velvetrace` | Ruby 3.0+, standard library only |
| `rust/` | `velvetrace` | Rust 2021, serde_json and ureq |
| `java/` | `com.velvetrace:velvetrace` | Java 17+, JDK only |
| `swift/` | `Velvetrace` | SwiftPM, iOS 15+ and macOS 12+ |
| `kotlin/` | `com.velvetrace:velvetrace` | Kotlin JVM, JDK only |
| `react-native/` | `@velvetrace/react-native` | React Native, builds on the Node package |
| `flutter/` | `velvetrace` | Flutter, http package |

## Framework wrappers

| Folder | Package | What it adds |
| --- | --- | --- |
| `frameworks/nextjs/` | `@velvetrace/nextjs` | Script props for layouts, request pageviews, proxy route handler |
| `frameworks/nuxt/` | `@velvetrace/nuxt` | Nuxt plugin with route pageviews, Nitro forwarding handler |
| `frameworks/astro/` | `@velvetrace/astro` | Astro integration that injects the tracker, request pageviews |
| `frameworks/remix/` | `@velvetrace/remix` | Location change tracking, loader pageviews, resource route |
| `frameworks/express/` | `@velvetrace/express` | Pageview middleware and error handler |

The JavaScript packages are npm workspaces. From this folder:

```bash
npm install
npm test
```

Python tests run with `python3 -m unittest discover -s python/tests`
and Ruby tests with `ruby -I ruby/lib ruby/test/test_velvetrace.rb`.

## Shared behaviour

Configuration is the same everywhere, with naming adjusted per
language: `websiteId` (required), `baseUrl` (default
`http://localhost:3000`, set it to your Velvetrace instance), optional
`apiKey`, `optOut`, `flushAt`, flush interval, timeout, retry count and
exposure recording.

- Pageviews, events and AI generations go to `POST /api/send`, batched
  to `POST /api/batch` in groups of up to 100.
- Identify uses the `identify` payload type. Group sends a
  `group-identify` event and attaches the group fields to later events.
- Revenue is an event with `revenue` and `currency` in its data, which
  the server records as a revenue row. There is no payment provider
  sync.
- Flag evaluation reads `GET /api/velvetrace/experiments/config`, assigns a
  variant by a deterministic weighted hash of website, key and visitor,
  and records one `experiment-exposure` event per result.
- Retries cover network errors, timeouts, HTTP 429 and 5xx, with
  exponential backoff. `flush()` reports sent and dropped counts
  instead of throwing.
- No cookies are read, set, or sent. The session cache token is kept in
  memory only. Opting out drops the queue and stops all sending,
  including flag lookups.
