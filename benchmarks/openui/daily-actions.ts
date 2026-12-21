import assert from "node:assert/strict";
import { dailyBriefs } from "./daily";
import { once } from "node:events";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import express from "express";
import { chromium, type Page } from "playwright-core";
import type {} from "./visual";
import type { Raw } from "./review";

const id = process.argv[2];
assert.match(id ?? "", /^\d[\dTZ-]+$/);
const root = process.env.IUI_REPLAY_ROOT ?? "output/openui";
const dir = join(root, id);
const rows: Raw[] = readFileSync(join(dir, "outputs.jsonl"), "utf8")
  .trim()
  .split("\n")
  .map((l) => JSON.parse(l));
assert.equal(rows.length, 60);
// The visual runner builds the application locally before this check.
const server = express()
  .use(express.static(join(root, "web")))
  .listen(0, "127.0.0.1");
await once(server, "listening");
const address = server.address();
assert.ok(address && typeof address === "object");
const origin = "http://127.0.0.1:" + address.port;
const browser = await chromium.launch();

async function check(page: Page, r: Raw): Promise<string> {
  const [topic, expected] = r.brief.split("-");
  if (
    expected === "markdown" &&
    (topic !== "sales" || !process.argv.includes("--fixed"))
  )
    return "";
  await page.evaluate(
    ({ source, request }) => window.bench.load("display", source, request),
    {
      source: r.source,
      request: dailyBriefs.find((q) => q.name === r.brief)!.prompt,
    },
  );
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (let i = 0; i < 90; i++) {
      await new Promise(requestAnimationFrame);
      if (i >= 4 && !document.querySelector(".iui-loading")) break;
    }
  });
  const view = page.locator("#view");
  const text = await view.innerText();
  if (expected === "markdown") {
    const fractions = view.locator("math mfrac");
    if (
      !(await fractions.count()) ||
      !(await fractions.first().isVisible()) ||
      !/50\s*%/.test(text)
    )
      return "A visible fraction and percentage are required.";
    return "";
  }
  if (topic === "lunch") {
    const choices = view.getByRole("radio");
    if (
      (await choices.count()) !== 3 ||
      !["tacos", "sushi", "pizza"].every((s) => text.toLowerCase().includes(s))
    )
      return "Three selectable lunch options are missing.";
    for (const choice of await choices.all()) {
      await choice.click();
      if (!(await choice.isChecked())) return "The vote did not change.";
    }
  } else if (topic === "packing") {
    const choices = view.locator(
      'button[role="checkbox"],button[role="switch"],input[type="checkbox"]:visible',
    );
    if ((await choices.count()) !== 4) return "Missing checklist controls.";
    for (const option of await choices.all()) {
      if (await option.isDisabled())
        return "Markdown task-list checkboxes are disabled.";
      const before = await option.isChecked();
      await option.click();
      if ((await option.isChecked()) === before)
        return "Checklist did not toggle.";
    }
  } else if (topic === "newsletter") {
    const fields = view.locator("input:visible");
    if ((await fields.count()) !== 2) return "Two signup fields are required.";
    for (const input of await fields.all()) {
      const email = await input.evaluate((node) =>
        /email/i.test(
          (node as HTMLInputElement).name +
            " " +
            (node as HTMLInputElement).type,
        ),
      );
      await input.fill(email ? "sam@example.org" : "Sam");
    }
    await view.locator("button:visible").first().click();
    const submitted = await page.evaluate(() =>
      window.bench.actions().filter((a) => a.type === "submit"),
    );
    if (
      !submitted.some(
        (a) =>
          Object.values(a.value as Record<string, string>).includes("Sam") &&
          Object.values(a.value as Record<string, string>).includes(
            "sam@example.org",
          ),
      )
    )
      return "The signup action did not deliver both fields.";
  } else if (topic === "training") {
    if (
      !text.includes("60%") ||
      !(await view.getByRole("button", { name: /continue/i }).count())
    )
      return "Progress or continue action is missing.";
    await view
      .getByRole("button", { name: /continue/i })
      .first()
      .click();
    if (
      !(await page.evaluate(() =>
        window.bench.actions().some((a) => a.type === "click"),
      ))
    )
      return "Continue did not emit a local click.";
  } else if (topic === "sales") {
    const cells = await view
      .locator(".iui-chart tbody tr")
      .evaluateAll((nodes) =>
        nodes.map((n) =>
          Array.from(n.querySelectorAll("td"), (c) => c.textContent ?? ""),
        ),
      );
    if (
      cells.length !== 5 ||
      cells.some(
        (row, i) =>
          !row[0].startsWith(["Mon", "Tue", "Wed", "Thu", "Fri"][i]) ||
          Number(row[1]) !== [12, 18, 15, 20, 25][i],
      )
    )
      return "The five chart values are not rendered correctly.";
  }
  return "";
}
try {
  const outcomes = await Promise.all(
    [1100, 390].map(async (width) => {
      const page = await browser.newPage({ viewport: { width, height: 850 } });
      page.setDefaultTimeout(2400);
      await page.route("**/*", (route) =>
        route
          .request()
          .url()
          .startsWith(origin + "/")
          ? route.continue()
          : route.abort(),
      );
      await page.goto(
        origin +
          "/benchmarks/openui/browser.html" +
          (process.argv.includes("--archived-v3") ? "?snapshot=v3" : ""),
      );
      await page.evaluate(() => window.bench.ready);
      const failures: Record<number, string> = {};
      for (const row of rows) {
        const reason = await check(page, row);
        if (reason) failures[row.index] = reason;
      }
      await page.close();
      return { width, failures };
    }),
  );
  writeFileSync(
    join(dir, "rendered/actions.json"),
    JSON.stringify(outcomes, null, 2),
  );
  console.log(outcomes);
} finally {
  await browser.close();
  server.close();
  server.closeAllConnections();
}
