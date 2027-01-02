import { inspectEveryday } from "../everyday/probes";
import config from "../../vite.config";
import { build } from "vite";
import { chromium } from "playwright-core";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import express from "express";
import { once } from "node:events";
import assert from "node:assert/strict";
import type { Raw } from "./review";
import type { Format } from "./catalog";
import { renderer, studyLayout } from "./variants";
import type { UIAction } from "@intelligent-ui/react/shadcn";
import { standardContracts } from "@intelligent-ui/react/protocol";

export type RenderCheck = {
  issues: string[];
  diagnostics: string[];
  adapterFixes?: string[];
  repairs?: readonly import("@intelligent-ui/react/normalizer").Repair[];
  content: string;
  controls: string[];
  charts: number;
  digest?: string;
  tables: number;
  height: number;
  tested?: boolean;
  clicked?: boolean;
  extra?: string;
  panels?: number;
  numbered?: boolean;
};
declare global {
  interface Window {
    bench: {
      panels: () => Promise<string[]>;
      load: (format: Format, source: string, request?: string) => void;
      ready: Promise<unknown>;
      inspect: () => RenderCheck;
      actions: () => UIAction[];
    };
  }
}
const run = process.argv[2];
if (!run || !/^[\dTZ-]+$/.test(run)) throw Error("Provide run ID");
const base = join(process.env.IUI_REPLAY_ROOT ?? "output/openui", run);
const out = join(base, "rendered");
const pageRoot = join(process.env.IUI_REPLAY_ROOT ?? "output/openui", "web");
const preview = process.argv.includes("--preview");
const manifest = JSON.parse(readFileSync(join(base, "manifest.json"), "utf8"));
const mdocui =
  process.argv
    .find((a) => a.startsWith("--mdocui="))
    ?.slice("--mdocui=".length) ??
  (manifest.mdocuiRenderer === "0.13.0" ? "void" : undefined);
if (mdocui !== undefined) {
  assert.ok(
    process.argv.includes("--v1") &&
      (mdocui === "version" || mdocui === "void"),
  );
}
const pagePath =
  "/benchmarks/openui/browser.html" +
  (process.argv.includes("--v1")
    ? process.argv.includes("--frozen-series")
      ? "?benchmark=1&snapshot=release"
      : "?benchmark=1"
    : process.argv.includes("--archived")
      ? "?snapshot=v1"
      : process.argv.includes("--archived-v3")
        ? "?snapshot=v3"
        : process.argv.includes("--archived-v2")
          ? "?snapshot=v2"
          : "") +
  (mdocui ? "&mdocui=" + encodeURIComponent(mdocui) : "");
const bundle = process.argv.includes("--skip-build");
const selected = process.argv
  .find((a) => a.startsWith("--only="))
  ?.slice(7)
  .split(",")
  .map(Number);
if (!bundle)
  await build({
    configFile: false,
    plugins: config.plugins,
    resolve: config.resolve,
    worker: config.worker,
    root: process.cwd(),
    publicDir: "public",
    logLevel: "error",
    build: {
      outDir: pageRoot,
      emptyOutDir: true,
      rolldownOptions: { input: ["benchmarks/openui/browser.html"] },
    },
  });
mkdirSync(join(out, "images"), { recursive: true });
const rows: Raw[] = readFileSync(join(base, "outputs.jsonl"), "utf8")
  .trim()
  .split("\n")
  .map((s) => JSON.parse(s))
  .sort((a, b) => a.index - b.index);
const displayOnly = ["display-types", "display-default"].includes(
  manifest.experiment,
);
const v1 = displayOnly || manifest.experiment === "benchmark-v1";
if (v1) {
  assert.ok(process.argv.includes("--v1"));
  assert.equal(manifest.plan.length, displayOnly ? 264 : 1320);
  if (displayOnly) assert.ok(rows.every((r) => r.format === "display"));
} else studyLayout(manifest);
const { plan } = manifest;
const partial = process.argv.includes("--partial");
if (!partial) assert.equal(rows.length, plan.length);
assert.equal(new Set(rows.map((r) => r.index)).size, rows.length);
rows.forEach(({ index, brief, band, format, repeat }, i) => {
  if (!partial) assert.equal(index, i);
  assert.deepEqual({ brief, band, format, repeat }, plan[index]);
});
const server = express().use(express.static(pageRoot)).listen(0, "127.0.0.1");
await once(server, "listening");
const addr = server.address();
assert.ok(addr && typeof addr === "object");
const origin = "http://127.0.0.1:" + addr.port;
const browser = await chromium.launch();
const queue = (
  selected
    ? rows.filter((x) => selected.includes(x.index))
    : preview
      ? rows.filter((r) => r.index < 15)
      : rows
).flatMap((r) => [1100, 390].map((width) => ({ r, width })));
const total = queue.length;
let done = 0;
async function lane() {
  const page = await browser.newPage();
  await page.route("**/*", (route) =>
    route
      .request()
      .url()
      .startsWith(origin + "/")
      ? route.continue()
      : route.abort(),
  );
  page.setDefaultTimeout(10000);
  await page.goto(origin + pagePath);
  await page.evaluate(() => window.bench.ready);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 100)));
  async function render(format: Format, source: string, request?: string) {
    errors.length = 0;
    await page.evaluate(
      ({ format, source, request }) =>
        window.bench.load(format, source, request),
      { format, source, request },
    );
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        Array.from(document.images, (img) => img.decode().catch(() => {})),
      );
      for (let i = 0; i < 120; i++) {
        await new Promise(requestAnimationFrame);
        if (
          i >= 3 &&
          !document.querySelector('.iui-loading, .prose[aria-busy="true"]')
        )
          return;
      }
      if (document.querySelector('.prose[aria-busy="true"]'))
        throw Error("Markdown did not finish rendering");
    });
    if (v1)
      await page.evaluate(async () => {
        await Promise.all(
          [...document.images].map((im) => im.decode().catch(() => {})),
        );
      });
    const result = await page.evaluate(() => window.bench.inspect());
    if (errors.length) result.issues.push("page-error");
    return result;
  }
  for (;;) {
    const next = queue.shift();
    if (!next) break;
    const { width, r } = next;
    const stem = r.index + "-" + width;
    if (
      process.argv.includes("--resume") &&
      existsSync(join(out, stem + ".json"))
    ) {
      done++;
      continue;
    }
    await page.setViewportSize({ width, height: 850 });
    const request =
      (manifest.experiment === "daily-routing" ||
        manifest.experiment === "everyday-display") &&
      !pagePath.includes("?snapshot=")
        ? manifest.questions.find((q: { name: string }) => q.name === r.brief)
            .prompt
        : undefined;
    const result = await render(renderer(r.format), r.source, request);
    await page.screenshot({
      type: "jpeg",
      quality: 77,
      path: join(out, "images", stem + ".jpg"),
      fullPage: true,
      animations: "disabled",
    });
    const everyday =
      manifest.experiment === "everyday-display" ||
      (v1 && !/^b[1-5]-/.test(r.brief));
    if (everyday) {
      try {
        await inspectEveryday(page, r.brief, result);
      } catch {
        result.issues.push("control-error");
      }
    }
    const more = await page
      .evaluate(() => window.bench.panels())
      .catch(() => {
        result.issues.push("panel-error");
        return [] as string[];
      });
    result.extra = more.filter(Boolean).join("\n");
    result.panels = more.length;
    if (more.some((s) => !s)) result.issues.push("empty-panel");
    const click = page
      .locator(
        '#view button[data-slot="button"]:not(:disabled):not([aria-haspopup])',
      )
      .filter({ visible: true })
      .first();
    if (!everyday && (await click.count())) {
      result.tested = true;
      try {
        await page.evaluate(() => {
          window.bench.actions().length = 0;
        });
        await click.click({ timeout: 1800 });
        result.clicked = await page.evaluate(
          () =>
            window.bench.actions().length > 0 ||
            !!document.querySelector("[role=dialog]") ||
            !!document.querySelector("[role=alertdialog]"),
        );
      } catch {
        result.clicked = false;
      }
    }
    writeFileSync(
      join(out, stem + ".json"),
      JSON.stringify({ ...result, index: r.index, width }) + "\n",
    );
    done++;
    if (done % 80 === 0) console.log(done, total);
  }
  await page.close();
}
try {
  await Promise.all(Array.from({ length: 4 }, lane));
  console.log(done, "browser checks", browser.version());
  if (!preview && !selected && !partial) {
    const checks = rows.map((r) => ({
      index: r.index,
      desktop: JSON.parse(
        readFileSync(join(out, r.index + "-1100.json"), "utf8"),
      ),
      mobile: JSON.parse(
        readFileSync(join(out, r.index + "-390.json"), "utf8"),
      ),
    }));
    writeFileSync(join(out, "checks.json"), JSON.stringify(checks));
    const catalog = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    await catalog.goto(origin + pagePath);
    await catalog.evaluate(() => window.bench.ready);
    const results = [];
    for (const contract of standardContracts) {
      const check = await catalog.evaluate(async (source) => {
        window.bench.load("display", source);
        await Promise.all(
          Array.from(document.images, (img) => img.decode().catch(() => {})),
        );
        for (let i = 0; i < 120; i++) {
          await new Promise(requestAnimationFrame);
          if (i >= 3 && !document.querySelector(".iui-loading")) break;
        }
        return window.bench.inspect();
      }, contract.example);
      results.push({ name: contract.name, ...check });
    }
    writeFileSync(join(out, "catalog.json"), JSON.stringify(results, null, 2));
    console.log(
      "standard components",
      results.length,
      results.filter((x) => x.issues.length).map((x) => [x.name, x.issues]),
    );
    assert.equal(results.filter((x) => x.issues.length).length, 0);
  }
} finally {
  await browser.close();
  server.close();
  server.closeAllConnections();
}
