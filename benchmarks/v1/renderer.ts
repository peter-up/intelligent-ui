import { checkUpdatedViews } from "./renderer-check";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { unpack, replay } from "./archive";
import { pair, read, trials, browserIssues } from "./evidence";
import { score, type Decision, type Report } from "./results";
import changes from "./renderer-review.json";

const root = "output/renderer-replay";
const { id, files, report: original } = unpack();
assert.equal(id, changes.id);
const dir = join(root, id);
const out = join(dir, "rendered");
const baseline = join("output/replay-v1", id, "rendered/images");
const shots = [1100, 390];
function run() {
  mkdirSync(out, { recursive: true });
  if (
    !changes.edits.every((r) =>
      shots.every((w) =>
        existsSync(join(baseline, r.index + "-" + w + ".jpg")),
      ),
    )
  )
    replay();
  for (const f of ["manifest.json", "started.jsonl", "outputs.jsonl"])
    writeFileSync(join(dir, f), files[f]);
  for (const task of ["openui/visual", "v1/readability"])
    execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "benchmarks/" + task + ".ts",
        id,
        ...(task === "openui/visual" ? ["--v1", "--frozen-series"] : []),
      ],
      {
        env: { ...process.env, IUI_REPLAY_ROOT: root, OPENAI_API_KEY: "" },
        stdio: "inherit",
      },
    );
}
function compare() {
  for (const f of ["manifest.json", "started.jsonl", "outputs.jsonl"])
    assert.equal(read(join(dir, f)), files[f]);
  const narrow = JSON.parse(read(join(dir, "review/narrow.json")));
  assert.deepEqual(
    narrow,
    [],
    "Review new wrapping failures before accepting this replay",
  );
  const reviews: Record<string, Decision> = JSON.parse(files["reviews.json"]);
  const raw = trials(dir);
  const edits = new Map(changes.edits.map((x) => [x.index, x]));
  assert.deepEqual(
    original.rows
      .filter((r) => r.note.includes("letter-by-letter"))
      .map((r) => r.index),
    changes.edits.filter((e) => e.kind === "header").map((e) => e.index),
  );
  for (const edit of changes.edits) {
    const row = original.rows[edit.index];
    assert.equal(row.key, edit.key);
    assert.equal(row.pass, false);
    const views = pair(dir, raw[edit.index]);
    assert.deepEqual(browserIssues(raw[edit.index], views), []);
    if (edit.kind === "poll") {
      assert.equal(row.brief, "poll");
      for (const c of views) {
        assert.ok(c.repairs?.some((x) => x.code === "tag-pipe"));
        assert.doesNotMatch(c.content, /<\|/);
      }
    }
    reviews[edit.key] = { pass: edit.passed, note: edit.note };
  }
  writeFileSync(join(dir, "reviews.json"), JSON.stringify(reviews, null, 2));
  const updated = score(dir, id);
  for (const [i, r] of updated.rows.entries()) {
    const old = original.rows[i];
    assert.equal(r.key, old.key);
    assert.equal(r.pass, edits.get(i)?.passed ?? old.pass);
    for (const k of [
      "input",
      "output",
      "cached",
      "totalMs",
      "firstMs",
      "system",
    ] as const)
      assert.equal(r[k], old[k]);
    if (!edits.has(i)) assert.deepEqual(r, old, "Unexpected change at " + i);
  }
  comparisonPage(updated);
  console.table(
    updated.summary.map((s) => ({
      track: s.track,
      format: s.format,
      pass: s.pass,
      n: s.n,
      stable: s.stable,
      briefs: s.briefs,
    })),
  );
  console.log("Open", join(out, "index.html"));
}
function comparisonPage(updated: Report) {
  const before = join(out, "before");
  mkdirSync(before, { recursive: true });
  const esc = (s: string) =>
    s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const names: Record<string, string> = {
    display: "Intelligent UI",
    openui: "OpenUI Lang",
    a2ui: "A2UI",
    mdocui: "mdocui",
    "json-render": "json-render",
  };
  const answers = trials(dir);
  const summary = updated.summary
    .map((s, i) => {
      const a = original.summary[i];
      return `<tr><td>${names[s.format]}</td><td>${s.track}</td><td>${a.pass} → <b>${s.pass}</b> / ${s.n}</td><td>${a.stable} → <b>${s.stable}</b> / ${s.briefs}</td></tr>`;
    })
    .join("");
  const cards = changes.edits
    .slice()
    .sort(
      (a, b) =>
        Number(updated.rows[b.index].format === "display") -
        Number(updated.rows[a.index].format === "display"),
    )
    .map((e) => {
      const r = updated.rows[e.index];
      for (const w of shots) {
        const f = r.index + "-" + w + ".jpg";
        copyFileSync(join(baseline, f), join(before, f));
      }
      return `<details id="row-${e.index}"><summary><strong>${names[r.format]} · ${r.brief} · #${e.index}</strong><span class="${r.pass ? "yes" : "no"}">${r.pass ? "Recovered" : "Layout fixed · task incomplete"}</span></summary><p>${esc(r.note)}</p><div class="pair">${["before", "images"].map((folder, i) => `<div><b>${i ? "Updated" : "Original"}</b><img loading="lazy" alt="${i ? "Updated" : "Original"} screenshot" data-path="${folder}/${e.index}-" src="${folder}/${e.index}-390.jpg"></div>`).join("")}</div><details><summary>Original model output</summary><pre>${esc(answers[e.index].source)}</pre></details></details>`;
    })
    .join("");
  writeFileSync(
    join(out, "index.html"),
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Renderer replay · Intelligent UI</title><style>
 body{background:#f5f7fa;color:#142033;font:16px/1.5 system-ui;margin:36px auto;padding:0 18px;max-width:1060px}small{font-weight:700;color:#365cc7}h1{font-size:clamp(28px,4.6vw,46px);letter-spacing:-.04em;margin:8px 0}p{color:#43506b;max-width:84ch}details,table{background:white;border-radius:10px;padding:12px 16px;margin:10px 0}summary,nav{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}summary{cursor:pointer}summary strong:before{content:"＋ ";color:#365cc7}details[open]>summary strong:before{content:"− "}.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}.pair img{width:100%;display:block;margin-top:10px;border:1px solid #e8ebf0}.yes{color:#087557}.no{color:#9b3c28}table{width:100%;border-collapse:collapse;font-size:14px}td,th{padding:7px;text-align:left;border-bottom:1px solid #e8ebf0}tr:nth-child(5){border-bottom:3px solid #c4cbea}nav{background:#f5f7fa;position:sticky;top:0;padding:12px 0;align-items:center}select{font:inherit;border:1px solid #ddd;border-radius:7px;padding:7px}pre{overflow-wrap:anywhere;white-space:pre-wrap}details{scroll-margin-top:100px}@media(max-width:600px){td,th{padding:4px;font-size:12px}}
 </style><small>INTELLIGENT UI / OFFLINE REPLAY</small><h1>What changed in the renderer?</h1><p>1,320 archived responses · unchanged prompts, usage and timings. This post-generation regression check reuses the original reviews except for the cases below. It is separate from the frozen v1.0 comparison.</p>
 <table><thead><tr><th>Framework</th><th>Track</th><th>Task passes</th><th>All four passed</th></tr></thead><tbody>${summary}</tbody></table>
 <p>All 33 cramped headers recovered. Four of these screens still miss a separate requirement. One additional poll recovered from malformed tag delimiters.</p>
 <nav><b>Original and updated screenshots</b><select aria-label="Viewport"><option value="390">Phone · 390 px</option><option value="1100">Desktop · 1100 px</option></select></nav>${cards}
 <script>document.querySelector('select').onchange=e=>document.querySelectorAll('img').forEach(img=>img.src=img.dataset.path+e.target.value+'.jpg');const t=document.getElementById(location.hash.slice(1)||'row-466');if(t)t.open=true;</script></html>`,
  );
}
if (!process.argv.includes("--report-only")) run();
await checkUpdatedViews(root, trials(dir));
compare();
