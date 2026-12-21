import { once } from "node:events";
import { join } from "node:path";
import assert from "node:assert/strict";
import express from "express";
import { chromium } from "playwright-core";
import type { Raw } from "../openui/review";
import type {} from "../openui/visual";
import { everydayBriefs } from "./questions";

// Replay-only checks against the original poll payloads, independent of scoring.
export async function verifyPollActions(root: string, rows: Raw[]) {
  const server = express()
    .use(express.static(join(root, "web")))
    .listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    const origin = "http://127.0.0.1:" + address.port;
    await page.route("**/*", (route) =>
      route
        .request()
        .url()
        .startsWith(origin + "/")
        ? route.continue()
        : route.abort(),
    );
    await page.goto(origin + "/benchmarks/openui/browser.html");
    await page.evaluate(() => window.bench.ready);
    const request = everydayBriefs.find((q) => q.name === "poll")!.prompt;
    for (const width of [1100, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [index, field] of [
        [65, "meeting-activity"],
        [98, "activity"],
        [30, null],
      ] as const) {
        const row = rows.find((r) => r.index === index)!;
        assert.equal(row.brief, "poll");
        await page.evaluate(
          ({ source, request }) =>
            window.bench.load("display", source, request),
          { source: row.source, request },
        );
        if (field === null) {
          assert.equal(await page.getByRole("radio").count(), 0);
          await page.getByRole("button", { name: "Trivia" }).click();
          const events = await page.evaluate(() => window.bench.actions());
          assert.equal(events.length, 1);
          assert.equal(events[0].component, "FollowUpItem");
          assert.equal(events[0].type, "click");
          assert.equal(events[0].value, "Trivia");
        } else {
          assert.doesNotMatch(
            await page.locator("#view").innerText(),
            /<\s*Form\b/,
          );
          await page.getByRole("radio", { name: /trivia/i }).click();
          await page.getByRole("button", { name: /submit vote/i }).click();
          const submissions = await page.evaluate(() =>
            window.bench.actions().filter((a) => a.type === "submit"),
          );
          assert.equal(submissions.length, 1);
          assert.deepEqual(submissions[0].value, { [field]: "trivia" });
        }
      }
    }
    console.log(
      "Verified both form payloads and the original follow-up action at 1100 and 390 px.",
    );
  } finally {
    await browser.close();
    server.close();
    server.closeAllConnections();
  }
}
