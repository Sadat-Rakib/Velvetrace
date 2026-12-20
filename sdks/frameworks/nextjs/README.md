# Velvetrace for Next.js

The package lives in this repo under `sdks/frameworks/nextjs` and
is not published to npm yet, so install it from a local path or
workspace. It builds on the Node SDK in `sdks/node`.

## Usage

Add the tracker to your root layout:

```jsx
import { velvetraceScriptProps } from "@velvetrace/nextjs";

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        {children}
        <script {...velvetraceScriptProps({
          websiteId: "your-website-id",
          baseUrl: "https://velvetrace.example.com",
        })} />
      </body>
    </html>
  );
}
```

Server-side capture from a route handler, server action or middleware:

```js
import { createVelvetraceClient, pageviewFromRequest } from "@velvetrace/nextjs";

const velvetrace = createVelvetraceClient({
  websiteId: "your-website-id",
  baseUrl: "https://velvetrace.example.com",
});

pageviewFromRequest(velvetrace, request);
velvetrace.track("signup", { plan: "pro" });
await velvetrace.flush();
```

To serve the tracker from your own domain, add a proxy route at
`app/api/velvetrace/route.js` and point the script host at your site:

```js
import { createVelvetraceProxyHandler } from "@velvetrace/nextjs";

export const POST = createVelvetraceProxyHandler({
  websiteId: "your-website-id",
  baseUrl: "https://velvetrace.example.com",
});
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
