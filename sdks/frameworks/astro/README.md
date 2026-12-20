# Velvetrace for Astro

The package lives in this repo under `sdks/frameworks/astro` and
is not published to npm yet, so install it from a local path or
workspace. It builds on the Node SDK in `sdks/node`.

## Usage

Add the integration in `astro.config.mjs`:

```js
import { defineConfig } from "astro/config";
import velvetrace from "@velvetrace/astro";

export default defineConfig({
  integrations: [velvetrace({
    websiteId: "your-website-id",
    baseUrl: "https://velvetrace.example.com",
  })],
});
```

The integration injects the tracker script into every page. For
server-side capture from an endpoint or middleware:

```js
import { createVelvetraceClient, pageviewFromRequest } from "@velvetrace/astro";

const velvetrace = createVelvetraceClient({
  websiteId: "your-website-id",
  baseUrl: "https://velvetrace.example.com",
});

pageviewFromRequest(velvetrace, request);
velvetrace.track("signup", { plan: "pro" });
await velvetrace.flush();
```

If you would rather place the tag yourself, `velvetraceScriptTag(config)`
returns the script tag as a string.

## Configuration

The wrapper takes the same options as the Node SDK: `websiteId`
(required), `baseUrl` (default `http://localhost:3000`, set it to your
Velvetrace instance), optional `apiKey`, `optOut`, batching, timeout and
retry settings. The full table is in `sdks/node/README.md`.

Every capture method from the Node SDK is available on the client this
wrapper returns: pageview, event, identify, group, revenue, AI
generation, flag evaluation and opt-out. Revenue is an event with a
`revenue` amount and `currency`; there is no payment provider sync.

No cookies are read, set, or forwarded. The session cache token is kept
in memory only. When a visitor opts out, the queue is dropped and
nothing is sent.
