import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { dailyBriefs } from "./daily";
type Group = {
  mode: string;
  markdown: number;
  ui: number;
  mixed: number;
  invalid: number;
  correct: number;
  usable: number;
  both: number;
  stable: number;
};
type Row = {
  brief: string;
  repeat: number;
  index: number;
  predicted: string;
  match: boolean;
  usable: boolean;
  reason: string;
  input: number;
  output: number;
  totalMs: number;
};
export function dailyPage(
  { id, groups, rows }: { id: string; groups: Group[]; rows: Row[] },
  manifest: { systems: { display: string }; systemTokens: { display: number } },
  originals: { source: string }[],
  dir?: string,
  fixed = false,
  other?: "daily.html" | "daily-fixed.html",
) {
  const escape = (s: string) =>
    s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const score = (v: boolean) =>
    v ? '<b class="ok">Pass</b>' : '<b class="bad">Fail</b>';
  const picture = (i: number, w: number) =>
    !dir || !existsSync(join(dir, "images", i + "-" + w + ".jpg"))
      ? ""
      : '<img loading="lazy" alt="Viewport ' +
        w +
        '" src="data:image/jpeg;base64,' +
        readFileSync(join(dir, "images", i + "-" + w + ".jpg")).toString(
          "base64",
        ) +
        '"/>';
  const sum = (field: "correct" | "usable" | "both") =>
    groups.reduce((v, g) => v + g[field], 0);
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Daily chat · Markdown and UI</title>
<style>body{margin:36px auto;max-width:1040px;padding:0 20px;color:#151529;font:16px/1.55 system-ui}small{color:#5945de;font-weight:650}h1{font-size:clamp(30px,5vw,50px);letter-spacing:-.04em;line-height:1.08}h2{margin:32px 0 10px;font-size:21px}p{color:#50546c}.scroll{overflow:auto}table{border-collapse:collapse;text-align:right;white-space:nowrap;width:100%}th,td{padding:10px;border-bottom:1px solid #dadce5}th:first-child,td:first-child{text-align:left}.ok{color:#057848}.bad{color:#af2933}details{border:1px solid #dedfeb;margin:8px 0;padding:12px;border-radius:9px}summary{cursor:pointer}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f5fa;padding:14px;border-radius:8px}.pair{display:grid;grid-template-columns:1100fr 390fr;align-items:start;gap:14px}.pair img{max-width:100%;border:1px solid #dee0e9}@media(max-width:680px){.pair{grid-template-columns:1fr}}</style>
<small>INTELLIGENT UI / GPT-6 LUNA</small><h1>Did the answer use the right format?</h1>
<p>15 English requests · 4 runs each · 2 viewports · ${fixed ? "Current renderer on archived responses with the original question. Format is scored before recovery." : "Original Display prompt and renderer."}</p>
<h2>${sum("correct")}/60 matched the target format · ${sum("usable")}/60 usable · ${sum("both")}/60 both</h2>
${other ? `<p><a href="${other}">${fixed ? "See original renderer" : "See updated renderer"} on the same 60 replies →</a></p>` : ""}
<div class="scroll"><table><thead><tr><th>Expected</th><th>Markdown</th><th>UI</th><th>Mixed</th><th>Invalid</th><th>Matches</th><th>Usable</th><th>Both</th><th>All 4 match</th></tr></thead><tbody>${groups.map((g) => `<tr><td>${g.mode}</td><td>${g.markdown}</td><td>${g.ui}</td><td>${g.mixed}</td><td>${g.invalid}</td><td>${g.correct}/20</td><td>${g.usable}/20</td><td>${g.both}/20</td><td>${g.stable}/5</td></tr>`).join("")}</tbody></table></div>
<p>Only the user request was sent alongside the system message. The mode is determined by top-level prose and registered tags. A heading outside a poll counts as mixed. Text inside a card counts as UI. Usability separately checks both layouts, visible math, chart values and local interaction. This small purpose-built set measures single turns. It does not estimate general chat accuracy.</p>
<details><summary>System prompt · ${manifest.systemTokens.display} tokens</summary><pre>${escape(manifest.systems.display)}</pre></details>
${dailyBriefs
  .map(
    (q) =>
      `<h2>${q.name}</h2><p>${escape(q.prompt)}</p><p>Expected · ${escape(q.rubric)}</p>${rows
        .filter((r) => r.brief === q.name)
        .map(
          (r) =>
            `<details><summary>Run ${r.repeat} · ${r.predicted} · Format ${score(r.match)} · Usability ${score(r.usable)}</summary><p>${escape(r.reason)} ${r.input} in · ${r.output} out · ${r.totalMs} ms · #${r.index}</p><div class="pair">${picture(r.index, 1100)}${picture(r.index, 390)}</div><pre>${escape(originals[r.index].source)}</pre></details>`,
        )
        .join("")}`,
  )
  .join("")}
<p>Run <code>node replay.mjs daily${fixed ? " --fixed" : ""}</code> locally to regenerate all screenshots and rerun the interaction checks.</p><p>Run ${id}</p></html>`;
}
