import assert from "node:assert/strict";
import test from "node:test";
import { VelvetraceReactNative } from "../src/index.js";

test("screen views dedupe, opt-out persists through storage", async () => {
  const calls = [];
  const store = new Map();
  const storage = {
    getItem: async (key) => store.get(key) ?? null,
    setItem: async (key, value) => store.set(key, value),
  };
  const velvetrace = new VelvetraceReactNative({
    websiteId: "site-1",
    storage,
    flushIntervalMs: 0,
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return { ok: true, status: 200, json: async () => [] };
    },
  });
  assert.equal(velvetrace.screen("Home"), true);
  assert.equal(velvetrace.screen("Home"), false);
  assert.equal(velvetrace.screen("Settings"), true);
  velvetrace.track("tap", { id: "buy" });
  await velvetrace.flush();
  const items = JSON.parse(calls[0].init.body);
  assert.equal(items[0].payload.url, "/Home");
  assert.equal(items.length, 3);
  await velvetrace.setOptOutPersisted(true);
  assert.equal(store.get("velvetrace-opt-out"), "1");
  velvetrace.screen("Profile");
  await velvetrace.flush();
  assert.equal(calls.length, 1);
  await velvetrace.shutdown();
});
