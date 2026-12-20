# Velvetrace for Nuxt

The package lives in this repo under `sdks/frameworks/nuxt` and
is not published to npm yet, so install it from a local path or
workspace. It builds on the Node SDK in `sdks/node`.

## Usage

Register the plugin in `plugins/velvetrace.client.js`:

```js
import { createVelvetracePlugin } from "@velvetrace/nuxt";

export default defineNuxtPlugin(createVelvetracePlugin({
  websiteId: "your-website-id",
  baseUrl: "https://velvetrace.example.com",
}));
```

The plugin provides `$velvetrace` and tracks a pageview on every route
change. Use it anywhere:

```js
const { $velvetrace } = useNuxtApp();
$velvetrace.track("signup", { plan: "pro" });
$velvetrace.identify("user-123", { plan: "pro" });
```

To forward tracker payloads from your own domain, add
`server/api/velvetrace.post.js`:

```js
import { createVelvetraceServerHandler } from "@velvetrace/nuxt";

const handler = createVelvetraceServerHandler({
  websiteId: "your-website-id",
  baseUrl: "https://velvetrace.example.com",
});
export default defineEventHandler((event) => handler(event, readBody));
```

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
