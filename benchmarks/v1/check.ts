import { chromium } from "playwright-core";
import { once } from "node:events";
import express from "express";
import { build } from "vite";
import assert from "node:assert/strict";
import { writeFileSync, mkdirSync } from "node:fs";
import { parseDisplay } from "@intelligent-ui/react/display";
import {
  standardSlots,
  standardContracts,
  type VNode,
} from "@intelligent-ui/react/protocol";
import {
  convert,
  allFormats,
  examples,
  preflight,
  type Format,
} from "../openui/catalog";
import { prompts, buildPlan } from "./plan";
import { normalizeA2Ids, parseA2 } from "../openui/native";
import type {} from "../openui/visual";
import config from "../../vite.config";

function patches(s: string) {
  const tree = parseDisplay("<Card>" + s + "</Card>") as VNode[];
  const elements: Record<string, unknown> = {};
  function add(n: VNode): string {
    const id = "n" + Object.keys(elements).length;
    const props = { ...n.props };
    const record: { type: string; props: VNode["props"]; children?: string[] } =
      { type: n.type, props };
    elements[id] = record;
    const kids = n.children as VNode[];
    for (const [name, def] of standardSlots(n.type)) {
      const selected = kids.filter(
        (c) =>
          n.type !== "Form" || (name === "buttons") === (c.type === "Buttons"),
      );
      const ids = selected.map(add);
      if (name === "children") record.children = ids;
      else if (ids.length) props[name] = def.t === "ref" ? ids[0] : ids;
    }
    return id;
  }
  const root = add(tree[0]);
  return [
    { op: "add", path: "/root", value: root },
    ...Object.entries(elements).map(([id, value]) => ({
      op: "add",
      path: "/elements/" + id,
      value,
    })),
  ]
    .map((x) => JSON.stringify(x))
    .join("\n");
}
export async function check() {
  preflight();
  buildPlan();
  prompts();
  const invalid = convert(examples[0], "a2ui").replaceAll('"n1"', '"my-node"');
  assert.throws(() => parseA2(invalid));
  const msgs = invalid.split("\n").map((s) => JSON.parse(s));
  assert.equal(normalizeA2Ids(msgs), 1);
  assert.equal(
    parseA2(msgs.map((m) => JSON.stringify(m)).join("\n")).type,
    "Card",
  );
  const out = "output/bench-v1/preflight";
  await build({
    configFile: false,
    plugins: config.plugins,
    resolve: config.resolve,
    worker: config.worker,
    root: process.cwd(),
    publicDir: "public",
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
  const origin = "http://127.0.0.1:" + addr.port;
  const browser = await chromium.launch();
  const records: {
    format: Format;
    example: string;
    width: number;
    issues: string[];
    text: string;
  }[] = [];
  try {
    const scripts = [
      ...examples.map((s, i) => ({ name: i ? "form" : "dashboard", s })),
      ...standardContracts.map((c) => ({
        name: c.name,
        s: patches(c.example),
      })),
    ];
    let cursor = 0;
    await Promise.all(
      Array.from({ length: 5 }, async () => {
        const page = await browser.newPage();
        await page.route("**/*", (r) =>
          r
            .request()
            .url()
            .startsWith(origin + "/")
            ? r.continue()
            : r.abort(),
        );
        await page.goto(
          origin + "/benchmarks/openui/browser.html?benchmark=1&mdocui=void",
        );
        await page.evaluate(() => window.bench.ready);
        const cases = allFormats.flatMap((format) =>
          scripts.flatMap(({ name, s }) =>
            [390, 1100].map((width) => ({ name, s, format, width })),
          ),
        );
        while (cursor < cases.length) {
          const { name, s, format, width } = cases[cursor++];
          const source =
            format === "json-render" ? s : convert(s, format, true);
          await page.setViewportSize({ width, height: 850 });
          const r = await page.evaluate(
            async ({ source, format, name }) => {
              window.bench.load(format, source);
              for (let i = 0; i < 100; i++) {
                await new Promise(requestAnimationFrame);
                if (i >= 2 && !document.querySelector(".iui-loading")) break;
              }
              await document.fonts.ready;
              await Promise.all(
                [...document.images].map((im) => im.decode().catch(() => {})),
              );
              const check = window.bench.inspect();
              if (name === "form") {
                const form =
                  document.querySelector<HTMLFormElement>("#view form");
                if (
                  !form ||
                  !form.querySelector("input[type=email]") ||
                  !form.querySelector('button[type="submit"]')
                )
                  check.issues.push("form");
                else {
                  form.requestSubmit();
                  if (!window.bench.actions().some((a) => a.type === "submit"))
                    check.issues.push("submit");
                }
              }
              if (
                name === "dashboard" &&
                (!check.content.includes("128,400") ||
                  !check.charts ||
                  !check.tables)
              )
                check.issues.push("dashboard");
              if (
                name === "CheckBoxGroup" &&
                !document.querySelector('[role="checkbox"]')
              )
                check.issues.push("checkbox");
              if (
                name === "RadioGroup" &&
                !document.querySelector('[role="radio"]')
              )
                check.issues.push("radio");
              return check;
            },
            { source, format, name },
          );
          records.push({
            format,
            example: name,
            width,
            issues: r.issues,
            text: r.content,
          });
        }
      }),
    );
  } finally {
    await browser.close();
    server.close();
    server.closeAllConnections();
  }
  mkdirSync("output/bench-v1", { recursive: true });
  writeFileSync(
    "output/bench-v1/checks.json",
    JSON.stringify(records, null, 2),
  );
  const errors = records.filter((r) => r.issues.length);
  console.log(
    "Preflight",
    records.length,
    "checks,",
    errors.length,
    "failures",
  );
  if (errors.length) console.log(errors.slice(0, 15));
  for (const record of records) {
    const control = records.find(
      (c) =>
        c.format === "display" &&
        c.width === record.width &&
        c.example === record.example,
    )!;
    assert.equal(
      record.text.replace(/\s/g, ""),
      control.text.replace(/\s/g, ""),
      record.example + " " + record.format + " " + record.width,
    );
  }
  assert.equal(records.length, 720);
  assert.equal(errors.length, 0);
}
