import assert from "node:assert/strict";
import test from "node:test";
import { createVelvetracePlugin, createVelvetraceServerHandler } from "../src/index.js";

test("plugin provides velvetrace and tracks route changes", async () => {
  const calls = [];
  let afterEach;
  const router = { afterEach: (fn) => { afterEach = fn; } };
  const plugin = createVelvetracePlugin({
    websiteId: "s1", router, flushIntervalMs: 0,
    fetchImpl: async (url, init) => { calls.push({ url, init }); return { ok: true, status: 200, json: async () => ({}) }; },
  });
  let provided;
  const { provide } = plugin({ provide: (name, value) => { provided = [name, value]; } });
  assert.equal(provided[0], "velvetrace");
  afterEach({ fullPath: "/pricing" });
  await provide.velvetrace.flush();
  assert.equal(JSON.parse(calls[0].init.body).payload.url, "/pricing");
  await provide.velvetrace.shutdown();
});

test("server handler forwards to Velvetrace", async () => {
  let seen;
  const handler = createVelvetraceServerHandler({
    websiteId: "s1", baseUrl: "https://velvetrace.example.com",
    fetchImpl: async (url, init) => { seen = { url, init }; return { json: async () => ({ ok: true }) }; },
  });
  const result = await handler({ body: { type: "event", payload: {} } });
  assert.deepEqual(result, { ok: true });
  assert.equal(seen.url, "https://velvetrace.example.com/api/send");
});
