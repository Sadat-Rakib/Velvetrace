import assert from "node:assert/strict";
import test from "node:test";
import { velvetraceIntegration, velvetraceScriptTag } from "../src/index.js";

test("script tag is escaped and carries config", () => {
  const tag = velvetraceScriptTag({ websiteId: 's"1', baseUrl: "https://velvetrace.example.com/" });
  assert.ok(tag.includes('src="https://velvetrace.example.com/script.js"'));
  assert.ok(tag.includes('data-website-id="s&quot;1"'));
});

test("integration injects the tag inline", () => {
  const integration = velvetraceIntegration({ websiteId: "s1", baseUrl: "https://velvetrace.example.com" });
  let injected;
  integration.hooks["astro:config:setup"]({
    injectScript: (stage, content) => { injected = [stage, content]; },
  });
  assert.equal(injected[0], "page-inline");
  assert.ok(injected[1].includes("data-website-id=\"s1\""));
});
