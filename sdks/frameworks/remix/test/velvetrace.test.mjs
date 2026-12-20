import assert from "node:assert/strict";
import test from "node:test";
import { createVelvetraceClient, createVelvetraceResourceRoute, trackLocationChange } from "../src/index.js";

test("location change becomes a pageview", async () => {
  const calls = [];
  const velvetrace = createVelvetraceClient({
    websiteId: "s1", flushIntervalMs: 0,
    fetchImpl: async (url, init) => { calls.push({ url, init }); return { ok: true, status: 200, json: async () => ({}) }; },
  });
  trackLocationChange(velvetrace, { pathname: "/pricing", search: "?utm_source=x" }, { hostname: "shop.example.com" });
  await velvetrace.flush();
  const payload = JSON.parse(calls[0].init.body).payload;
  assert.equal(payload.url, "/pricing?utm_source=x");
  assert.equal(payload.hostname, "shop.example.com");
  await velvetrace.shutdown();
});

test("resource route forwards without cookies", async () => {
  let seen;
  const action = createVelvetraceResourceRoute({
    websiteId: "s1", baseUrl: "https://velvetrace.example.com",
    fetchImpl: async (url, init) => { seen = { url, init }; return new Response("{}", { status: 200 }); },
  });
  const request = new Request("https://shop.example.com/velvetrace", {
    method: "POST", body: "{}", headers: { cookie: "session=secret" },
  });
  const response = await action({ request });
  assert.equal(response.status, 200);
  assert.equal(seen.init.headers.cookie, undefined);
});
