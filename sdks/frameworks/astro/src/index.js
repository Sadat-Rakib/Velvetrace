// Velvetrace for Astro. velvetraceIntegration returns an Astro integration that
// injects the tracker script into every page. createVelvetraceClient and
// pageviewFromRequest cover server-side capture from endpoints and
// middleware. No cookies are read, set, or sent.

import { Velvetrace } from "@velvetrace/node";

export function createVelvetraceClient(config) {
  return new Velvetrace({ userAgent: "velvetrace-astro-sdk/0.1.0", ...config });
}

function attr(value) {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

export function velvetraceScriptTag(config = {}) {
  if (!config.websiteId) throw new Error("Velvetrace: websiteId is required");
  const baseUrl = String(config.baseUrl || "http://localhost:3000").replace(/\/+$/, "");
  const parts = [
    `src="${attr(config.scriptUrl || `${baseUrl}/script.js`)}"`,
    "defer",
    `data-website-id="${attr(config.websiteId)}"`,
    `data-host-url="${attr(baseUrl)}"`,
  ];
  if (config.tag) parts.push(`data-tag="${attr(config.tag)}"`);
  if (config.autoTrack === false) parts.push('data-auto-track="false"');
  if (config.autoPageview === false) parts.push('data-auto-pageview="false"');
  return `<script ${parts.join(" ")}></script>`;
}

export function velvetraceIntegration(config = {}) {
  const tag = velvetraceScriptTag(config);
  return {
    name: "@velvetrace/astro",
    hooks: {
      "astro:config:setup": ({ injectScript }) => {
        injectScript("page-inline", tag);
      },
    },
  };
}

export function pageviewFromRequest(velvetrace, request, options = {}) {
  const headers = request && request.headers;
  const get = (name) => (headers && typeof headers.get === "function"
    ? headers.get(name) || undefined : undefined);
  return velvetrace.pageview({
    url: options.url || (request && request.url) || "/",
    title: options.title,
    referrer: get("referer"),
    language: get("accept-language")?.split(",")[0],
    status: options.status,
    data: options.data,
  });
}

export { Velvetrace };
export default velvetraceIntegration;
