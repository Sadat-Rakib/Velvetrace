// Velvetrace for Express. velvetraceMiddleware records a pageview when each
// response finishes, with status and duration. velvetraceErrorHandler
// records an error event and passes the error on. Both use duck-typed
// req/res objects, so no express import is needed here. No cookies are
// read, set, or sent.

import { Velvetrace } from "@velvetrace/node";

export function createVelvetraceClient(config) {
  return new Velvetrace({ userAgent: "velvetrace-express-sdk/0.1.0", ...config });
}

export function velvetraceMiddleware(config = {}) {
  const velvetrace = config.velvetrace || createVelvetraceClient(config);
  const skip = typeof config.skip === "function"
    ? config.skip
    : (req) => req.method !== "GET";
  const middleware = (req, res, next) => {
    const started = Date.now();
    res.on("finish", () => {
      if (skip(req, res)) return;
      const host = (req.headers && req.headers.host) || config.hostname;
      velvetrace.pageview({
        url: host ? `https://${host}${req.originalUrl || req.url || "/"}` : (req.originalUrl || req.url || "/"),
        hostname: host ? String(host).split(":")[0] : undefined,
        referrer: req.headers && req.headers.referer,
        language: req.headers && req.headers["accept-language"]
          ? String(req.headers["accept-language"]).split(",")[0] : undefined,
        status: res.statusCode,
        data: { durationMs: Date.now() - started },
      });
    });
    if (typeof next === "function") next();
  };
  middleware.velvetrace = velvetrace;
  return middleware;
}

export function velvetraceErrorHandler(config = {}) {
  const velvetrace = config.velvetrace || createVelvetraceClient(config);
  const handler = (error, req, res, next) => {
    velvetrace.track("server-error", {
      name: (error && error.name) || "Error",
      message: String((error && error.message) || error).slice(0, 500),
      status: res && res.statusCode,
    }, { url: (req && (req.originalUrl || req.url)) || "/" });
    if (typeof next === "function") next(error);
  };
  handler.velvetrace = velvetrace;
  return handler;
}


// AI agents. Most AI agents fetch pages without running JavaScript, so
// the browser script never sees them. velvetraceAgents reports each request
// whose user agent looks like an AI agent, AI crawler or search engine
// to /api/agents/collect, with its real status code and duration.
// Requests from people are skipped here and never leave your server.
// The address is sent only so Velvetrace can group one agent's requests into
// a visit; Velvetrace hashes it and does not store it.
export const AGENT_PATTERN = /gptbot|chatgpt-user|oai-searchbot|openai|claude|anthropic|perplexity|gemini|google-extended|google-agent|googlebot|bingbot|duckduckbot|applebot|yandexbot|baiduspider|meta-external|meta-ai|ccbot|bytespider|amazonbot|cohere|duckassist|mistral|browser-use|firecrawl|jina|youbot|kagi|phind/i;

export function velvetraceAgents(config = {}) {
  const baseUrl = String(config.baseUrl || "http://localhost:3000").replace(/\/$/, "");
  const websiteId = config.websiteId;
  const pattern = config.pattern || AGENT_PATTERN;
  const send = config.fetch || globalThis.fetch;
  const queue = [];
  let timer = null;
  const flush = () => {
    timer = null;
    if (!queue.length || !send) return Promise.resolve();
    const hits = queue.splice(0, 100);
    const headers = { "content-type": "application/json" };
    if (config.agentKey) headers["x-velvetrace-agent-key"] = config.agentKey;
    return Promise.resolve(send(`${baseUrl}/api/agents/collect`, {
      method: "POST", headers, body: JSON.stringify({ websiteId, hits }),
    })).catch(() => undefined);
  };
  const middleware = (req, res, next) => {
    const ua = (req.headers && req.headers["user-agent"]) || "";
    if (websiteId && pattern.test(ua)) {
      const started = Date.now();
      res.on("finish", () => {
        queue.push({
          path: req.path || String(req.originalUrl || req.url || "/").split("?")[0],
          method: req.method, status: res.statusCode, userAgent: ua,
          ip: req.ip || (req.socket && req.socket.remoteAddress),
          durationMs: Date.now() - started, at: new Date().toISOString(),
        });
        if (queue.length >= 20) flush();
        else if (!timer) timer = setTimeout(flush, config.flushMs ?? 2000);
      });
    }
    if (typeof next === "function") next();
  };
  middleware.flush = flush;
  return middleware;
}

export { Velvetrace };
export default velvetraceMiddleware;
