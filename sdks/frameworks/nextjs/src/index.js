// Velvetrace for Next.js. Three pieces:
// - velvetraceScriptProps: props for the tracker script tag in a layout.
// - trackPageview / createVelvetraceClient: server-side capture from route
//   handlers, server actions, and middleware (duck-typed requests, so
//   no next/server import is needed here).
// - createVelvetraceProxyHandler: a route handler that forwards tracker
//   payloads to your Velvetrace instance from your own domain.
// No cookies are read, set, or forwarded.

import { Velvetrace } from "@velvetrace/node";

export function createVelvetraceClient(config) {
  return new Velvetrace({ userAgent: "velvetrace-nextjs-sdk/0.1.0", ...config });
}

export function velvetraceScriptProps(config = {}) {
  if (!config.websiteId) throw new Error("Velvetrace: websiteId is required");
  const baseUrl = String(config.baseUrl || "http://localhost:3000").replace(/\/+$/, "");
  const props = {
    src: config.scriptUrl || `${baseUrl}/script.js`,
    defer: true,
    "data-website-id": config.websiteId,
    "data-host-url": baseUrl,
  };
  if (config.tag) props["data-tag"] = config.tag;
  if (config.autoTrack === false) props["data-auto-track"] = "false";
  if (config.autoPageview === false) props["data-auto-pageview"] = "false";
  return props;
}

function header(request, name) {
  const headers = request && request.headers;
  if (!headers) return undefined;
  if (typeof headers.get === "function") return headers.get(name) || undefined;
  return headers[name] || headers[name.toLowerCase()] || undefined;
}

export function pageviewFromRequest(velvetrace, request, options = {}) {
  const url = options.url
    || (request && request.nextUrl && request.nextUrl.href)
    || (request && request.url)
    || "/";
  return velvetrace.pageview({
    url,
    title: options.title,
    referrer: header(request, "referer"),
    language: header(request, "accept-language")?.split(",")[0],
    status: options.status,
    data: options.data,
  });
}

// Route handler for app/api/velvetrace/route.js:
//   export const POST = createVelvetraceProxyHandler({ baseUrl, websiteId });
// The browser posts to your domain; this forwards to Velvetrace and returns
// its response. Cookie and authorization headers are not forwarded.
export function createVelvetraceProxyHandler(config = {}) {
  const baseUrl = String(config.baseUrl || "http://localhost:3000").replace(/\/+$/, "");
  const fetchImpl = config.fetchImpl || globalThis.fetch;
  return async function POST(request) {
    const body = await request.text();
    const upstream = await fetchImpl(`${baseUrl}/api/send`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": header(request, "user-agent") || "velvetrace-nextjs-sdk/0.1.0",
        ...(config.apiKey ? { "x-velvetrace-api-key": config.apiKey } : {}),
      },
      body,
      credentials: "omit",
    });
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: { "content-type": "application/json" },
    });
  };
}

export { Velvetrace };
export default createVelvetraceClient;
