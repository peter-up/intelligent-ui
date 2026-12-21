// Review aid only. A short line flags a view for inspection and never assigns a grade.
import { chromium } from "playwright-core";
import { once } from "node:events";
import express from "express";
import fs from "node:fs";
import assert from "node:assert/strict";
import { join } from "node:path";
import { blind, trials, keyOf } from "./evidence";
import type { Format } from "../openui/catalog";
const id = process.argv[2];
assert.match(id, /^[0-9TZ-]+$/);
const root = process.env.IUI_REPLAY_ROOT ?? "output/bench-v1";
const dir = join(root, id);
const views = blind(dir, id);
const quorum = new Set(views.map((x) => x.key));
const tasks = trials(dir)
  .filter((r) => quorum.has(keyOf(id, r)))
  .flatMap((r) => [1100, 390].map((w) => ({ r, w })));
const server = express()
  .use(express.static(join(root, "web")))
  .listen(0, "127.0.0.1");
await once(server, "listening");
const addr = server.address();
assert.ok(addr && typeof addr === "object");
const base = "http://127.0.0.1:" + addr.port;
const b = await chromium.launch();
try {
  let i = 0;
  const issues: [string, number, string, string[]][] = [];
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      const p = await b.newPage();
      await p.route("**/*", (r) =>
        r
          .request()
          .url()
          .startsWith(base + "/")
          ? r.continue()
          : r.abort(),
      );
      await p.goto(base + "/benchmarks/openui/browser.html?benchmark=1");
      await p.evaluate(() => window.bench.ready);
      while (i < tasks.length) {
        const { r, w } = tasks[i++];
        await p.setViewportSize({ width: w, height: 850 });
        const flagged = await p.evaluate(
          async ({ format, source }) => {
            window.bench.load(format, source);
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
            const problems = [];
            const root = document.querySelector("#view")!;
            const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
            let t;
            while ((t = walk.nextNode())) {
              if (
                (t.textContent ?? "").trim().length < 7 ||
                t.parentElement?.closest(
                  "svg,option,style,script,math,[aria-hidden=true]",
                )
              )
                continue;
              const range = document.createRange();
              range.selectNodeContents(t);
              const lines = Array.from(range.getClientRects()).filter(
                (a) => a.width > 0 && a.height > 5,
              );
              if (
                lines.length >= 5 &&
                (t.textContent ?? "").trim().length / lines.length < 3
              )
                problems.push((t.textContent ?? "").trim().slice(0, 55));
            }
            return problems;
          },
          { format: r.format as Format, source: r.source },
        );
        if (flagged.length) issues.push([keyOf(id, r), w, r.brief, flagged]);
      }
    }),
  );
  fs.writeFileSync(
    join(dir, "review", "narrow.json"),
    JSON.stringify(issues, null, 2),
  );
  console.log(
    tasks.length,
    "screens",
    issues.length,
    "flags",
    new Set(issues.map((x) => x[0])).size,
  );
} finally {
  await b.close();
  server.close();
  server.closeAllConnections();
}
