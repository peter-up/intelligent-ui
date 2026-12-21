import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import type { Browser } from "playwright-core";
import type { Repair } from "@intelligent-ui/react/normalizer";
import { normalizationCases } from "./normalizer-cases";

export async function testNormalizer(browser: Browser, base: string) {
  const output = "output/normalizer";
  mkdirSync(output, { recursive: true });
  const report = [];
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 150));
  });
  page.setDefaultTimeout(7000);
  let source = "",
    mode = "display";
  // Use only local fixtures. This still exercises the application SSE, worker,
  // renderer and inspector, with no model request.
  await page.route("**/api/conversation", (route) =>
    route.continue({
      postData: JSON.stringify({ mode, source, stream: false }),
    }),
  );
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const load = async () => {
    await page.goto("about:blank");
    await page.goto(
      new URL(mode === "display" ? "/#summary" : "/#bagels", base).href,
    );
    await page.locator("article .actions").first().waitFor();
    await page.waitForFunction(() => !document.querySelector(".iui-loading"));
    await page.evaluate(async () => {
      await document.fonts.ready;
      for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame);
    });
    assert.equal(
      await page
        .locator("article .error,article .iui-issue,article [role=alert]")
        .count(),
      0,
    );
  };
  async function inspect(): Promise<Repair[]> {
    await button("查看源码").click();
    const edit = page.getByLabel("源码编辑器");
    assert.equal(await edit.inputValue(), source);
    await button("诊断").click();
    const diagnostics = JSON.parse(await edit.inputValue());
    await button("关闭").click();
    return diagnostics.normalizationRepairs;
  }
  try {
    for (const item of normalizationCases) {
      source = item.source;
      let repairs: Repair[] = [];
      for (const width of [1100, 390]) {
        await page.setViewportSize({ width, height: 850 });
        await load();
        const view = page.locator("article .iui-document").first();
        await view.waitFor();
        const actual = await inspect();
        assert.deepEqual(
          actual.map(({ code, line }) => ({ code, line })),
          item.expected,
        );
        if (repairs.length) assert.deepEqual(actual, repairs);
        repairs = actual;
        for (const change of repairs) {
          if (change.code === "child-text")
            await view.getByText(change.after.slice(0, 36)).first().waitFor();
          if (change.code === "schema-default")
            await view
              .locator(".recharts-bar-rectangle path")
              .first()
              .waitFor();
          if (change.code === "bare-enum")
            assert.ok(
              (await view
                .locator('.iui-list[data-number="true"] .iui-item')
                .count()) >= 3,
            );
          if (change.code === "lift-nested") {
            const form = view
              .locator("form")
              .filter({ has: page.locator("[name=transfer_to]") });
            assert.deepEqual(
              await form
                .locator(":scope > [data-iui-field] > label")
                .allTextContents(),
              ["From", "To", "Amount"],
            );
            await form.locator("[name=transfer_from]").selectOption("checking");
            await form.locator("[name=transfer_to]").selectOption("savings");
            await form.locator("[name=transfer_amount]").fill("25.50");
            assert.deepEqual(
              await form.evaluate((el) =>
                Object.fromEntries(new FormData(el as HTMLFormElement)),
              ),
              {
                transfer_from: "checking",
                transfer_to: "savings",
                transfer_amount: "25.50",
              },
            );
            await button("Review transfer").click();
            await page.getByText(/本地演示 · account-transfer/).waitFor();
          }
        }
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        );
        await view.screenshot({
          path: output + "/" + item.index + "-" + width + ".png",
          animations: "disabled",
        });
      }
      report.push({
        index: item.index,
        brief: item.brief,
        strict: item.reason,
        repairs,
      });
    }
    mode = "interactive";
    source = "<TextContent>来自交互运行时</TextContent>";
    await load();
    await page.getByText("来自交互运行时").waitFor();
    assert.deepEqual(
      (await inspect()).map((r) => r.code),
      ["child-text"],
    );
    assert.deepEqual(errors, []);
    writeFileSync(
      output + "/repairs.json",
      JSON.stringify(report, null, 2) + "\n",
    );
    console.log("✓ Normalizer · 7 份原文、10 处修复、两种宽度与 Worker 诊断");
  } finally {
    await page.close();
  }
}
