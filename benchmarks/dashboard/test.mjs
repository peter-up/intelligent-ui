import { chromium } from "playwright-core";
import { once } from "node:events";
import express from "express";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
const server = express()
  .use("/intelligent-ui", express.static("output/benchmark"))
  .listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port + "/intelligent-ui/";
const browser = await chromium.launch();
mkdirSync("output/benchmark-tests", { recursive: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 160));
});
page.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
await page.route("**/*", (r) => {
  if (r.request().url().startsWith(url)) return r.continue();
  errors.push(r.request().url().slice(0, 110));
  return r.abort();
});
page.setDefaultTimeout(6000);
const btn = (name) => page.getByRole("button", { name, exact: true });
const text = (s) => page.getByText(s, { exact: true }).first().waitFor();
const fits = () =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const shot = (name) =>
  page.screenshot({ path: "output/benchmark-tests/" + name + ".png" });
try {
  for (const line of readFileSync("output/benchmark/SHA256SUMS.txt", "utf8")
    .trim()
    .split("\n")) {
    const [hash, file] = line.split("  ");
    assert.equal(
      createHash("sha256")
        .update(readFileSync("output/benchmark/" + file))
        .digest("hex"),
      hash,
    );
  }
  await page.goto(url + "v1/");
  await text("Release candidate results");
  assert.equal(await page.locator("#prior tbody tr").count(), 5);
  await page.locator("#edition-link").click();
  await text("Original v1.0 results");
  await page.locator("#edition-link").click();
  await text("Release candidate results");
  for (const [label, n] of [
    ["Screen tasks", 920],
    ["Everyday display", 400],
  ]) {
    await btn(label).click();
    assert.equal(await page.locator("#matrix button").count(), n);
    assert.equal(await page.locator("#metrics tbody tr").count(), 5);
    assert.equal(await page.locator("#systems details").count(), 5);
    await page.locator("#status").selectOption("fail");
    await page.locator("#matrix button.fail").first().click();
    await page.locator("dialog").waitFor();
    if (await page.locator("dialog img").count()) {
      assert.equal(await page.locator("dialog img").count(), 2);
      await page
        .locator("dialog img")
        .first()
        .evaluate((el) => el.decode());
    }
    await btn("Close").click();
    await page.locator("#status").selectOption("all");
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await fits());
    assert.ok(
      await page.locator("#matrix tbody td:first-child").evaluateAll(
        (cells) =>
          cells.length > 0 &&
          cells.every((cell) => {
            const r = document.createRange();
            r.selectNodeContents(cell);
            return (
              r.getClientRects().length === 1 &&
              cell.scrollWidth <= cell.clientWidth + 1
            );
          }),
      ),
      "Keep each task name readable on one line",
    );
    await page.setViewportSize({ width: 1440, height: 960 });
  }
  await page.locator("#default-link").click();
  await text("Default prompt · Intelligent UI");
  assert.equal(await page.locator("#systems details").count(), 1);
  for (const [label, count, passed, stable] of [
    ["Everyday display", 80, 80, 20],
    ["Screen tasks", 184, 177, 41],
  ]) {
    await btn(label).click();
    assert.equal(await page.locator("#matrix button").count(), count);
    assert.equal(await page.locator("#matrix button.pass").count(), passed);
    const cells = await page.locator("#metrics tbody td").allTextContents();
    assert.deepEqual(cells.slice(0, 4), [
      "Intelligent UI",
      passed + "/" + count,
      stable + "/" + count / 4,
      "1,059",
    ]);
  }
  await page.locator("#matrix button.fail").first().click();
  assert.equal(
    await page.locator("dialog pre").last().textContent(),
    readFileSync("prompts/generated-display.txt", "utf8").trim(),
  );
  await btn("Close").click();
  await page.locator("#edition-link").click();
  await text("Release candidate results");
  await page.goto(url + "everyday.html");
  assert.equal(await page.locator("section").count(), 20);
  assert.equal(
    await page
      .locator("section details .bad")
      .filter({ hasText: "Fail" })
      .count(),
    1,
  );
  await text("79/80 · 98.8%");
  await page.locator("section details summary .bad").click();
  assert.match(
    await page.locator("details[open] pre").innerText(),
    /FollowUpBlock/,
  );
  assert.equal(await page.locator("section details").count(), 160);
  assert.equal(await page.locator("table").count(), 6);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await fits());
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto(url + "daily.html");
  assert.equal(await page.locator("details").count(), 61);
  await page
    .getByText("50/60 matched the target format", { exact: false })
    .waitFor();
  await page.goto(url);
  for (const [batch, size] of [
    ["5 frameworks", 920],
    ["Markdown + UI", "mixed"],
    ["A/B/C", "abc"],
    ["Shorthand", "sdk-v2"],
    ["3 frameworks", 552],
    ["Single run", 138],
    ["5 prompts", "prompts"],
    ["SDK prompts", "sdk"],
  ]) {
    await btn(batch).click();
    await page.waitForFunction(
      (n) => document.querySelectorAll(".trials tbody button").length === n,
      size === "abc"
        ? 552
        : size === "mixed" || String(size).startsWith("sdk")
          ? 368
          : size === "prompts"
            ? 920
            : size,
    );
    await text("System / call");
    const info = JSON.parse(
      readFileSync("output/benchmark/data/" + size + ".json", "utf8"),
    );
    for (const type of ["summary", "results", "bands"]) {
      const csv = readFileSync(
        "output/benchmark/" + size + "-" + type + ".csv",
        "utf8",
      )
        .trim()
        .split(/\r?\n/);
      assert.match(csv[0], /systemTokens$/);
      assert.ok(csv.slice(1).every((l) => /,"\d+"$/.test(l)));
    }
    for (const [i, format] of (size === "mixed"
      ? ["a", "mixed"]
      : size === "abc"
        ? ["a", "b", "c"]
        : String(size).startsWith("sdk")
          ? ["sdk-minimal", "sdk-compact"]
          : size === "prompts"
            ? ["full", "compact", "minimal", "sdk-minimal", "names-only"]
            : ["display", "json-render", "mdocui", "openui", "a2ui"]
    )
      .slice(0, info.summary.length)
      .entries()) {
      assert.equal(
        await page
          .locator(".table:not(.trials) tbody tr")
          .nth(i)
          .locator("td")
          .nth(size === 138 ? 4 : 5)
          .innerText(),
        info.systemTokens[format].toLocaleString("en-US"),
      );
      if (
        size !== "mixed" &&
        size !== "abc" &&
        size !== 920 &&
        size !== "prompts" &&
        !String(size).startsWith("sdk")
      )
        continue;
      if (!i) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await shot(
          size === "sdk"
            ? "sdk-" +
                (page.viewportSize().width === 390 ? "mobile" : "desktop")
            : size === "prompts"
              ? "prompts"
              : "dashboard",
        );
      }
      await page
        .locator(".trials td:nth-child(" + (i + 2) + ") .passed")
        .first()
        .click();
      const view = page.frameLocator(".liveTrial").locator("#view");
      await view.locator("*").first().waitFor({ state: "attached" });
      await page.waitForFunction(
        () =>
          document
            .querySelector("iframe")
            ?.contentDocument?.querySelector("#view")
            ?.innerText?.trim().length > 10,
      );
      if (!i)
        await shot(
          size === "sdk"
            ? "sdk-preview"
            : size === "prompts"
              ? "prompt-preview"
              : "preview",
        );
      await btn("System prompt").click();
      assert.equal(
        await page.locator("dialog pre code").textContent(),
        info.systems[format],
      );
      await btn("Close").click();
    }
    if (size === "mixed") {
      await text("178/184");
      await text("41/46");
    }
    if (size === "abc") {
      assert.equal(await page.locator(".trials button").count(), 552);
      await text("171/184 (92.9%)");
      await text("44/46");
      await text("37/46");
    }
    if (size === "sdk") {
      await btn("Compare response 22").click();
      const view = page.frameLocator(".liveTrial").locator("#view");
      await view.getByText("Subscribe", { exact: true }).waitFor();
      assert.equal(await view.getByText("The Weekly Product Brief").count(), 0);
      await btn("Updated").click();
      await view.getByText("The Weekly Product Brief").waitFor();
      await text("Task passed");
      await btn("Close").click();
      await btn("Compare response 31").click();
      await view.getByText("FormControl could not be displayed").waitFor();
      await btn("Updated").click();
      await view.locator("select").waitFor();
      assert.equal(await view.locator("select option").count(), 6);
      await btn("Close").click();
      await btn("Compare response 176").click();
      await view
        .getByText("Power Network Operator Console", { exact: true })
        .first()
        .waitFor();
      assert.equal(
        await view.getByText("Output (MW)", { exact: true }).count(),
        0,
      );
      await btn("Updated").click();
      await view.getByText("Output (MW)", { exact: true }).first().waitFor();
      await view.getByText("1820", { exact: true }).first().waitFor();
      await btn("Close").click();
      await text("169/184 (91.8%)");
      await btn("Compare response 218").click();
      await btn("Updated").click();
      await view.getByText(/invalid-series-values/).waitFor();
      await text("Task failed");
      await text("Browser failed");
      await btn("Close").click();
      await btn("Compare response 131").click();
      await view.getByText("Incomplete chart data").waitFor();
      await btn("Updated").click();
      await view.locator(".iui-chart svg.recharts-surface").first().waitFor();
      await btn("Close").click();
    }
    if (size === "prompts") {
      await btn("Compare response 184").click();
      const view = page.frameLocator(".liveTrial").locator("#view");
      await view
        .getByText("Juniper &amp; Stone Café", { exact: true })
        .waitFor();
      await btn("Updated").click();
      await view.getByText("Juniper & Stone Café", { exact: true }).waitFor();
      await text("Task passed");
      await btn("Original").click();
      await view
        .getByText("Juniper &amp; Stone Café", { exact: true })
        .waitFor();
      await btn("Close").click();
      await btn("Compare response 24").click();
      await view.getByText("Label could not be displayed").first().waitFor();
      await btn("Updated").click();
      await view
        .getByText("Current headcount", { exact: true })
        .first()
        .waitFor();
      assert.equal(
        await view.getByText("Label could not be displayed").count(),
        0,
      );
      await btn("Close").click();
    }
    assert.ok(await fits());
    if (
      size === "mixed" ||
      size === "abc" ||
      size === 920 ||
      size === "prompts" ||
      String(size).startsWith("sdk")
    ) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await shot(
        size === "sdk"
          ? "sdk-" + (page.viewportSize().width === 390 ? "mobile" : "desktop")
          : size === "prompts"
            ? "prompt-mobile"
            : "mobile",
      );
      assert.ok(await fits());
      await page.setViewportSize({ width: 1440, height: 960 });
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS benchmark · five renderers · SDK comparison · 12 archives · system tokens · CSV · local previews · desktop and mobile",
  );
} finally {
  await browser.close();
  server.close();
}
