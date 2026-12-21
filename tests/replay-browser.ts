import { build } from "esbuild";
import type { Browser } from "playwright-core";
import type { ReplayCase } from "./replay-harness";
export async function renderCases(browser: Browser, cases: ReplayCase[]) {
  const bundle = await build({
    entryPoints: ["tests/replay-harness.tsx"],
    platform: "browser",
    bundle: true,
    write: false,
    format: "iife",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.route("**/*", (r) => r.abort());
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    return await page.evaluate((items) => {
      const { replay } = window as unknown as {
        replay: (cases: ReplayCase[]) => Array<{
          id: string;
          rendered: boolean;
          metrics: boolean;
          action: boolean;
          pass: boolean;
          clicked: boolean;
        }>;
      };
      return replay(items);
    }, cases);
  } finally {
    await page.close();
  }
}
