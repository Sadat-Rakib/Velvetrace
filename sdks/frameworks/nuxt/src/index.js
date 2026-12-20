// Velvetrace for Nuxt. createVelvetracePlugin returns a Nuxt plugin function
// that provides $velvetrace and, when a router is available, tracks a
// pageview on every route change. createVelvetraceServerHandler is a Nitro
// style handler for server/api/velvetrace.post.js that forwards tracker
// payloads from your own domain. No cookies are read, set, or sent.

import { Velvetrace } from "@velvetrace/node";

export function createVelvetraceClient(config) {
  return new Velvetrace({ userAgent: "velvetrace-nuxt-sdk/0.1.0", ...config });
}

export function createVelvetracePlugin(config = {}) {
  const velvetrace = createVelvetraceClient(config);
  return function velvetracePlugin(nuxtApp) {
    const router = config.router
      || (nuxtApp && nuxtApp.$router)
      || (nuxtApp && nuxtApp.vueApp && nuxtApp.vueApp.config
        && nuxtApp.vueApp.config.globalProperties.$router);
    if (router && typeof router.afterEach === "function"
      && config.autoPageview !== false) {
      router.afterEach((to) => {
        velvetrace.pageview({
          url: (to && (to.fullPath || to.path)) || "/",
          title: typeof document !== "undefined" ? document.title : undefined,
          hostname: typeof location !== "undefined" ? location.hostname : undefined,
        });
      });
    }
    if (nuxtApp && typeof nuxtApp.provide === "function") {
      nuxtApp.provide("velvetrace", velvetrace);
    }
    return { provide: { velvetrace } };
  };
}

// Nitro handler: export default createVelvetraceServerHandler({ baseUrl }).
// Accepts an h3 event (readBody provided by the caller) or a plain
// object with a body, so it stays testable outside Nuxt.
export function createVelvetraceServerHandler(config = {}) {
  const baseUrl = String(config.baseUrl || "http://localhost:3000").replace(/\/+$/, "");
  const fetchImpl = config.fetchImpl || globalThis.fetch;
  return async function handler(event, readBody) {
    const body = typeof readBody === "function"
      ? await readBody(event)
      : (event && event.body);
    const upstream = await fetchImpl(`${baseUrl}/api/send`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": "velvetrace-nuxt-sdk/0.1.0",
        ...(config.apiKey ? { "x-velvetrace-api-key": config.apiKey } : {}),
      },
      body: typeof body === "string" ? body : JSON.stringify(body || {}),
      credentials: "omit",
    });
    return upstream.json().catch(() => ({}));
  };
}

export { Velvetrace };
export default createVelvetracePlugin;
