import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { labels, everydayArms, type EverydayArm } from "./plan";
import { everydayBriefs, bands } from "./questions";
import syntax from "../archive/syntax-review.json";
import type { EverydayReport } from "./report";

export function everydayPage(
  report: EverydayReport,
  m: { systems: Record<EverydayArm, string> },
  answers: { source: string }[],
  dir?: string,
) {
  const { rows, summary, id } = report;
  const escape = (s: string) =>
    s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const picture = (i: number, w: number) => {
    if (!dir) return "";
    const f = join(dir, "images", i + "-" + w + ".jpg");
    return existsSync(f)
      ? `<img loading="lazy" alt="Rendered at ${w} px" src="data:image/jpeg;base64,${readFileSync(f).toString("base64")}">`
      : "";
  };
  const sections = {
    all: "All 20 tasks",
    static: "15 static tasks",
    prose: "Short answers",
    lists: "Lists and agendas",
    tables: "Simple tables",
    widgets: "Controls and charts",
  };
  const summaryTable = (band: keyof typeof sections) =>
    `<h2>${sections[band]}</h2><div class="scroll"><table><thead><tr>${["Prompt", "Task pass", "4/4", "Browser", "Markdown only", "System", "Input", "Output", "Total", "First text", "Mean", "Median", "P95"].map((h) => "<th>" + h + "</th>").join("")}</tr></thead><tbody>${summary
      .filter((r) => r.band === band)
      .map(
        (r) =>
          `<tr><th>${labels[r.arm]}</th><td><b>${r.passes}/${r.n} · ${r.rate.toFixed(1)}%</b></td><td>${r.stable}/${r.briefs}</td><td>${r.browser}/${r.n}</td><td>${r.markdown}/${r.n}</td><td>${r.system}</td>${[r.input, r.output, r.total].map((x) => "<td>" + x.toFixed(1) + "</td>").join("")}${[r.first, r.ms, r.p50, r.p95].map((x) => "<td>" + (x / 1000).toFixed(2) + "s</td>").join("")}</tr>`,
      )
      .join("")}</tbody></table></div>`;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>Everyday display · Intelligent UI</title>
 <style>
 body{background:#fbfbfd;color:#151529;max-width:1240px;margin:40px auto;padding:0 20px;font:15px/1.55 system-ui;font-variant-numeric:tabular-nums}small,a{color:#5945de;font-weight:650}h1{font-size:clamp(32px,5vw,54px);letter-spacing:-.04em;line-height:1.1;margin:12px 0}h2{font-size:22px;margin:28px 0 8px}h3{margin:8px 0}p{color:#50546c;max-width:86ch}nav{display:flex;gap:16px;flex-wrap:wrap}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;text-align:right;white-space:nowrap;background:white}th,td{padding:10px;border-bottom:1px solid #dedfeb}th:first-child{text-align:left;position:sticky;left:0;background:white}thead th{font-size:13px;color:#53536a}.good{color:#057848}.bad{color:#af2933}details{background:white;border:1px solid #dedfeb;margin:8px 0;padding:12px;border-radius:10px;min-width:0}summary{cursor:pointer}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f5fa;padding:13px;border-radius:7px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(330px,100%),1fr));gap:12px}.grid>div{min-width:0}img{width:100%;height:auto;box-sizing:border-box;border:1px solid #dee0e9;margin-top:10px}img+img{max-width:390px}section{border-top:1px solid #dedfeb;margin:20px 0;padding-top:8px}.note{padding:8px 15px;background:#eeecfb;border-radius:8px}
 </style>
 <small>INTELLIGENT UI / GPT-6 LUNA</small>
 <h1>Everyday display</h1><p>20 English tasks · 4 attempts each · ${rows.length} responses · 70 components · one renderer</p>
 <nav><a href="#groups">Task groups</a><a href="#systems">System prompts</a><a href="#examples">Rendered answers</a><a href="#method">Scoring</a></nav>
 ${id === syntax.everyday.id && rows.some((r) => r.repairs === "unwrap") ? '<p class="note">Renderer replay on the same answers. Two checklists and two polls recovered. Markdown First went from 75 to 79 passes. The follow-up buttons remain independent choices.</p>' : ""}
 ${summaryTable("all")}${summaryTable("static")}
 <p>Tokens per call include system tokens in the input. The 4/4 column counts tasks that passed on all four attempts. The static subset excludes the five chart and interaction tasks.</p>
 <div id="groups">${bands.map(summaryTable).join("")}</div>
 <h2 id="method">Scoring</h2>
 <p>Both 1100 and 390 px layouts must work and meet the visible task requirements. Browser checks cover rendering errors, overflow, charts and local controls. The project assistant reviewed rendered evidence against the written rubrics. The format column reflects the model output before question-based recovery. No syntax earns a bonus. Timing measures generation and excludes local rendering.</p>
 <p>These are repeated attempts on a small, project-authored set. The same question is supplied to the renderer for every prompt. No external actions are performed. Run <code>npm run benchmark:legacy:everyday</code> to recreate the screenshots offline. Run ID ${escape(id)}</p>
 <h2 id="systems">System prompts</h2>${everydayArms.map((a) => `<details><summary>${labels[a]}</summary><pre>${escape(m.systems[a])}</pre></details>`).join("")}
 <h2 id="examples">Rendered answers</h2><p>Expand an attempt to inspect the raw answer and both views. Screenshots are included after an offline replay.</p>
 ${everydayBriefs
   .map(
     (q, i) =>
       `<section><small>${i + 1} / ${sections[q.band]}</small><h3>${escape(q.prompt)}</h3><p>${escape(q.rubric)}</p><div class="grid">${everydayArms
         .map(
           (a) =>
             `<div><b>${labels[a]}</b>${rows
               .filter((r) => r.brief === q.name && r.arm === a)
               .map(
                 (r) =>
                   `<details><summary>Run ${r.repeat} · <b class="${r.pass ? "good" : "bad"}">${r.pass ? "Pass" : "Fail"}</b> · ${r.output} out · ${(r.ms / 1000).toFixed(2)}s</summary><p>#${r.index} · ${r.format} · ${r.input} input · ${r.cached} cached · ${r.first} ms first text</p>${r.reason ? `<p class="bad">${escape(r.reason)}</p>` : ""}${r.repairs ? `<p class="note">Repairs · ${escape(r.repairs)}</p>` : ""}${picture(r.index, 1100)}${picture(r.index, 390)}<pre>${escape(answers[r.index].source)}</pre></details>`,
               )
               .join("")}</div>`,
         )
         .join("")}</div></section>`,
   )
   .join("")}</html>`;
}
