import { chromium } from "playwright-core";
import { build } from "vite";
import express from "express";
import assert from "node:assert/strict";
import { once } from "node:events";
import config from "../../vite.config";
import {
  allFormats,
  examples,
  convert,
  SCENARIOS,
  preflight,
  systems,
} from "./catalog";
import { judgeStructure } from "./score";
import type {} from "./visual";
preflight();
const out = "output/preflight-web";
await build({
  configFile: false,
  plugins: config.plugins,
  resolve: config.resolve,
  worker: config.worker,
  logLevel: "error",
  build: {
    outDir: out,
    emptyOutDir: true,
    rolldownOptions: { input: ["benchmarks/openui/browser.html"] },
  },
});
const server = express().use(express.static(out)).listen(0, "127.0.0.1");
await once(server, "listening");
const addr = server.address();
assert.ok(addr && typeof addr === "object");
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log(e.message.slice(0, 190)));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 240));
  });
  const base = "http://127.0.0.1:" + addr.port;
  await page.route("**/*", (r) =>
    r
      .request()
      .url()
      .startsWith(base + "/")
      ? r.continue()
      : r.abort(),
  );
  await page.goto(base + "/benchmarks/openui/browser.html");
  await page.evaluate(() => window.bench.ready);
  let bad = 0;
  for (const format of allFormats)
    for (const [i, s] of examples.entries()) {
      const source = format === "json-render" ? s : convert(s, format);
      assert.ok(systems[format].includes(source));
      const score = judgeStructure(SCENARIOS[0], format, source);
      const check = await page.evaluate(
        async ({ format, source }) => {
          window.bench.load(format, source);
          for (let frame = 0; frame < 120; frame++) {
            await new Promise(requestAnimationFrame);
            if (frame >= 3 && !document.querySelector(".iui-loading")) break;
          }
          return window.bench.inspect();
        },
        { format, source },
      );
      const ok =
        score.assertions &&
        !check.issues.length &&
        (i
          ? check.controls.some((s) => s.includes("email"))
          : check.charts === 1 &&
            check.tables === 1 &&
            check.content.includes("128,400"));
      if (!ok) bad++;
      console.log(
        format,
        i,
        ok,
        score.issues,
        check.diagnostics.slice(0, 3),
        check.issues,
        check.controls.length,
        check.content.slice(0, 195).replaceAll("\n", " "),
      );
    }
  assert.equal(bad, 0);
} finally {
  await browser.close();
  server.close();
  server.closeAllConnections();
}
