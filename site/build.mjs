// Builds the static landing page for Pulse Analytics.
// Sources live in site/src; the output is site/index.html, served as is
// (fonts and scripts sit next to it in site/landing). Run: node site/build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(here, "src", name), "utf8");
const arrow = (w) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13M13 6l6 6-6 6"/></svg>`;

const title = "Pulse Analytics: open-source analytics for people and AI agents";
const description = "Open-source web analytics that shows who visits your site, people and AI agents alike, on a server you own. No cookies and no stored IP addresses.";

const body = read("body.html")
  .replaceAll("{{ARROW26}}", arrow("2.6"))
  .replaceAll("{{ARROW}}", arrow("2.4"));

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:type" content="website">
<meta name="theme-color" content="#100c20">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="preload" href="/landing/inter.woff2" as="font" type="font/woff2" crossorigin>
<style>
${read("base.css")}
${read("extra.css")}
</style>
</head>
${body}
<script src="/landing/lenis.min.js"></script>
<script>
${read("script.js")}
</script>
</body>
</html>
`;

writeFileSync(join(here, "index.html"), html);
console.log(`Landing page built (${Math.round(html.length / 1024)} KB).`);
