import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { createVelvetraceClient, velvetraceErrorHandler, velvetraceMiddleware } from "../src/index.js";

function fakeVelvetrace(calls) {
  return createVelvetraceClient({
    websiteId: "s1", flushIntervalMs: 0,
    fetchImpl: async (url, init) => { calls.push({ url, init }); return { ok: true, status: 200, json: async () => ({}) }; },
  });
}

test("middleware records a pageview on finish", async () => {
  const calls = [];
  const velvetrace = fakeVelvetrace(calls);
  const middleware = velvetraceMiddleware({ velvetrace });
  const res = new EventEmitter();
  res.statusCode = 200;
  let nexted = false;
  middleware(
    { method: "GET", originalUrl: "/pricing", headers: { host: "shop.example.com", "accept-language": "en-US" } },
    res, () => { nexted = true; });
  assert.equal(nexted, true);
  res.emit("finish");
  await velvetrace.flush();
  const payload = JSON.parse(calls[0].init.body).payload;
  assert.equal(payload.url, "https://shop.example.com/pricing");
  assert.equal(payload.status, 200);
  assert.equal(typeof payload.data.durationMs, "number");
  await velvetrace.shutdown();
});

test("error handler records and forwards the error", async () => {
  const calls = [];
  const velvetrace = fakeVelvetrace(calls);
  const handler = velvetraceErrorHandler({ velvetrace });
  const error = new Error("boom");
  let forwarded;
  handler(error, { originalUrl: "/x" }, { statusCode: 500 }, (e) => { forwarded = e; });
  assert.equal(forwarded, error);
  await velvetrace.flush();
  const payload = JSON.parse(calls[0].init.body).payload;
  assert.equal(payload.name, "server-error");
  assert.equal(payload.data.message, "boom");
  await velvetrace.shutdown();
});
