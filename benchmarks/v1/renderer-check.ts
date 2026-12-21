import { chromium } from "playwright-core";
import { once } from "node:events";
import { join } from "node:path";
import express from "express";
import assert from "node:assert/strict";
import type { Raw } from "../openui/review";
import type { Format } from "../openui/catalog";
import changes from "./renderer-review.json";

export async function checkUpdatedViews(root: string, raw: Raw[]) {
  const server = express()
    .use(express.static(join(root, "web")))
    .listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const origin = "http://127.0.0.1:" + address.port;
  const b = await chromium.launch();
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(3500);
    await p.route("**/*", (r) =>
      r
        .request()
        .url()
        .startsWith(origin + "/")
        ? r.continue()
        : r.abort(),
    );
    await p.goto(origin + "/benchmarks/openui/browser.html?benchmark=1");
    await p.evaluate(() => window.bench.ready);
    for (const width of [320, 390, 768, 1100]) {
      await p.setViewportSize({ width, height: 850 });
      for (const edit of changes.edits) {
        const { format, source } = raw[edit.index];
        await p.evaluate(
          async ({ format, source }) => {
            window.bench.load(format, source);
            await document.fonts.ready;
            for (let i = 0; i < 100; i++) {
              await new Promise(requestAnimationFrame);
              if (i > 2 && !document.querySelector(".iui-loading")) break;
            }
          },
          { format: format as Format, source },
        );
        if (edit.kind === "header") {
          const headers = await p
            .locator("#view .iui-header:visible")
            .evaluateAll((nodes) =>
              nodes.map((n) => ({
                width: n.getBoundingClientRect().width,
                text: n.textContent?.trim() ?? "",
                overflow: n.scrollWidth > n.clientWidth + 2,
              })),
            );
          assert.ok(headers.length > 0, "Missing headers in " + edit.index);
          for (const h of headers)
            assert.ok(
              !h.overflow && (h.text.length < 7 || h.width >= 90),
              JSON.stringify({ width, index: edit.index, h }),
            );
        } else {
          assert.equal(await p.getByRole("radio").count(), 3);
          for (const name of ["Chess", "Trivia", "Karaoke"]) {
            await p.getByRole("radio", { name }).click();
            assert.equal(
              await p.getByRole("radio", { checked: true }).count(),
              1,
            );
            await p.getByRole("button", { name: "Submit vote" }).click();
            const event = await p.evaluate(() => window.bench.actions().at(-1));
            assert.equal(event?.type, "submit");
            assert.deepEqual(event?.value, { activity: name.toLowerCase() });
          }
        }
      }
    }
    console.log(
      "Verified 33 header layouts and poll submission at 320, 390, 768 and 1100 px.",
    );
  } finally {
    await b.close();
    server.close();
    server.closeAllConnections();
  }
}
