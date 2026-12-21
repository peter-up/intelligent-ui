import type { Page } from "playwright-core";
import type { RenderCheck } from "../openui/visual";
import { everydayBriefs } from "./questions";

// Run after the initial screenshot. Only test local behavior.
export async function inspectEveryday(
  page: Page,
  brief: string,
  result: RenderCheck,
) {
  const root = page.locator("#view");
  const task = everydayBriefs.find((q) => q.name === brief)!;
  const fail = (issue: string) => result.issues.push(issue);
  if (!result.content.trim()) fail("empty-answer");
  if (/\\(?:frac|times|boxed|begin)\b|\$\$|\\\(|\\\[/.test(result.content))
    fail("raw-math");
  if (await root.locator(".katex-error").count()) fail("math-error");
  if (task.band === "tables") {
    const table = root.locator("table:visible");
    if (
      !(await table.count()) ||
      !(await table.locator("tbody tr:visible").count())
    )
      fail("missing-table");
    result.tables = await table.count();
  }
  if (brief === "instructions") {
    result.numbered =
      (await root
        .locator("ol:visible, .iui-list[data-number=true]:visible")
        .count()) > 0;
  }
  if (brief === "bars" || brief === "trend") {
    const plot = root.locator(".iui-chart:visible");
    const values = brief === "bars" ? [14, 9, 22, 17] : [24, 31, 28, 35];
    const names =
      brief === "bars"
        ? [/north/i, /west/i, /east/i, /south/i]
        : [
            /\b(?:1|one)\b|^w(?:k)?1$/i,
            /\b(?:2|two)\b|^w(?:k)?2$/i,
            /\b(?:3|three)\b|^w(?:k)?3$/i,
            /\b(?:4|four)\b|^w(?:k)?4$/i,
          ];
    const rows = await plot
      .locator("tbody tr")
      .evaluateAll((ns) =>
        ns.map((n) =>
          Array.from(
            n.querySelectorAll("td"),
            (x) => x.textContent?.trim() || "",
          ),
        ),
      );
    const matches = names.map((re, i) =>
      rows.findIndex((row) => re.test(row[0]) && Number(row[1]) === values[i]),
    );
    if (
      rows.length !== 4 ||
      matches.some((idx, i) => idx < 0 || (brief === "trend" && idx !== i))
    )
      fail("wrong-chart-data");
    if (
      brief === "bars"
        ? (await plot.locator(".recharts-bar-rectangle path").count()) !== 4
        : (await plot.locator(".recharts-line-curve").count()) !== 1
    )
      fail("wrong-chart-type");
  }
  if (brief === "progress") {
    const bar = root.locator('[data-slot="progress-indicator"]');
    if (
      !result.content.includes("70%") ||
      !(await bar.count()) ||
      !(await bar
        .first()
        .evaluate((el) => el.getAttribute("style")?.includes("-30%")))
    )
      fail("progress");
    const button = root.getByRole("button", { name: /continue/i });
    if ((await button.count()) !== 1 || !(await button.isEnabled()))
      fail("continue");
    else {
      await button.click({ timeout: 1500 });
      if (
        !(await page.evaluate(() =>
          window.bench.actions().some((a) => a.type === "click"),
        ))
      )
        fail("continue-click");
    }
  }
  if (brief === "poll" || brief === "tasks") {
    const poll = brief === "poll";
    const names = poll
      ? ["chess", "trivia", "karaoke"]
      : ["keys", "wallet", "headphones", "glasses"];
    // Radix includes aria-hidden native inputs for form submission.
    // Count accessible controls once, regardless of the implementation.
    const controls = poll
      ? root.getByRole("radio")
      : root.getByRole("checkbox").or(root.getByRole("switch"));
    if (
      poll &&
      !(await controls.count()) &&
      (await root.locator("select:visible").count()) === 1
    ) {
      const select = root.locator("select:visible");
      const items = await select.locator("option").evaluateAll((ns) =>
        ns.map((n) => ({
          label: n.textContent || "",
          value: (n as HTMLOptionElement).value,
        })),
      );
      for (const name of names) {
        const option = items.find((o) => o.label.toLowerCase().includes(name));
        if (!option) {
          fail("missing-option");
          return;
        }
        await select.selectOption({ value: option.value }, { timeout: 1500 });
        if ((await select.inputValue()) !== option.value) fail("selection");
      }
      return;
    }
    if (!names.every((n) => result.content.toLowerCase().includes(n)))
      fail("missing-option");
    if ((await controls.count()) !== names.length) {
      fail("control-count");
      return;
    }
    const items = await controls.all();
    for (const option of items) {
      if (!(await option.isEnabled())) {
        fail("disabled");
        return;
      }
      const before = await Promise.all(items.map((x) => x.isChecked()));
      await option.click({ timeout: 1500 });
      const after = await Promise.all(items.map((x) => x.isChecked()));
      if (
        after.some(
          (v, i) =>
            v !==
            (poll
              ? items[i] === option
              : items[i] === option
                ? !before[i]
                : before[i]),
        )
      )
        fail("selection");
    }
  }
}
