import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { velvetraceAgents } from "../src/index.js";

function fakeRes(status) {
  const res = new EventEmitter();
  res.statusCode = status;
  return res;
}

test("velvetraceAgents reports agent requests and skips people", async () => {
  const sent = [];
  const mw = velvetraceAgents({
    websiteId: "site-1", baseUrl: "https://velvetrace.test/", agentKey: "k1", flushMs: 5,
    fetch: async (url, init) => { sent.push({ url, init }); return {}; },
  });
  const agent = { headers: { "user-agent": "Mozilla/5.0 (compatible; ChatGPT-User/1.0)" }, path: "/pricing", method: "GET", ip: "203.0.113.9" };
  const person = { headers: { "user-agent": "Mozilla/5.0 (Macintosh) Safari/605" }, path: "/", method: "GET" };
  const r1 = fakeRes(404); mw(agent, r1, () => {}); r1.emit("finish");
  const r2 = fakeRes(200); mw(person, r2, () => {}); r2.emit("finish");
  await mw.flush();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, "https://velvetrace.test/api/agents/collect");
  assert.equal(sent[0].init.headers["x-velvetrace-agent-key"], "k1");
  const body = JSON.parse(sent[0].init.body);
  assert.equal(body.websiteId, "site-1");
  assert.equal(body.hits.length, 1);
  assert.equal(body.hits[0].path, "/pricing");
  assert.equal(body.hits[0].status, 404);
});
