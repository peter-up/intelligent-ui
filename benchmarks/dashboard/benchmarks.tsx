import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Coins,
  Timer,
  Search,
  X,
  ArrowDown,
  ArrowUp,
} from "lucide-react";
import {
  Code,
  comparison,
  num,
  time,
  replay,
  Tabs,
  type Batch,
  type Result,
  type Trial,
} from "./shared";

function useBatch(size: string) {
  const [data, set] = useState<Batch>(),
    [error, fail] = useState(false);
  useEffect(() => {
    let current = true;
    set(undefined);
    fail(false);
    fetch("./data/" + size + ".json")
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d) => {
        if (current) set(d);
      })
      .catch(() => {
        if (current) fail(true);
      });
    return () => {
      current = false;
    };
  }, [size]);
  return { data, error };
}
const metrics = [
  {
    label: "Task success",
    icon: CheckCircle2,
    value: (s: Result) => s.pct,
    format: (n: number) => n.toFixed(1) + "%",
    up: true,
  },
  {
    label: "Tokens per response",
    icon: Coins,
    value: (s: Result) => (s.input + s.output) / s.n,
    format: (n: number) => num(Math.round(n)),
    up: false,
  },
  {
    label: "Generation time",
    icon: Timer,
    value: (s: Result) => s.meanTotalMs,
    format: time,
    up: false,
  },
];
function Charts({ data }: { data: Batch }) {
  const { formats, names } = comparison(
    "full" in data.systems,
    "sdk-compact" in data.systems,
    data.batch === "abc",
    data.batch === "mixed",
  );
  const rows = formats
    .filter((f) => data.summary.some((s) => s.format === f))
    .map((f) => data.summary.find((r) => r.format === f)!);
  return (
    <div className="charts">
      {metrics.map((m) => {
        const max = m.up ? 100 : Math.max(...rows.map(m.value));
        return (
          <div className="chartBox" key={m.label}>
            <div className="between">
              <h3>
                <m.icon />
                {m.label}
              </h3>
              <span className="trend">
                {m.up ? <ArrowUp /> : <ArrowDown />}
                {m.up ? "Higher" : "Lower"} is better
              </span>
            </div>
            {rows.map((row, i) => (
              <div className={"meter m" + i} key={row.format}>
                <span>{names[i]}</span>
                <div>
                  <i style={{ width: (100 * m.value(row)) / max + "%" }} />
                </div>
                <b>{m.format(m.value(row))}</b>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
function Detail({
  batch,
  trial,
  size,
  close,
}: {
  batch: Batch;
  trial: Trial;
  size: string;
  close: () => void;
}) {
  const [body, set] = useState("Loading…"),
    [tab, choose] = useState("Preview");
  const { formats, names } = comparison(
    size === "prompts",
    size.startsWith("sdk"),
    size === "abc",
    size === "mixed",
  );
  const [preview, setPreview] = useState("Original");
  const updated = preview === "Updated" && !!trial.update;
  const q = batch.questions.find((q) => q.name === trial.brief)!;
  useEffect(() => {
    const controller = new AbortController();
    fetch("./data/" + size + "-" + trial.index + ".txt", {
      signal: controller.signal,
    })
      .then((r) => r.text())
      .then(set)
      .catch(() => {
        if (!controller.signal.aborted) set("Unable to load output.");
      });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", key);
    return () => {
      controller.abort();
      window.removeEventListener("keydown", key);
    };
  }, [trial.index, size, close]);
  return (
    <dialog
      className="trial"
      aria-label="Trial details"
      ref={(d) => {
        if (d && !d.open) d.showModal();
      }}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="detail">
        <div className="between">
          <span className="eyebrow">
            {names[formats.indexOf(trial.format)]} · Run {trial.repeat}
          </span>
          <button autoFocus aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <h2>{q.prompt.split(". ")[0]}</h2>
        <p>
          {num(batch.systemTokens[trial.format])} system · {num(trial.input)} in
          · {num(trial.output)} out · {time(trial.ms)} total
        </p>
        <div className="checks">
          {[
            [size === "mixed" ? "UI-only" : "Strict", trial.strict],
            ["Browser", updated ? trial.update?.browserPass : trial.clean],
            ["Task", updated ? trial.update?.pass : trial.pass],
          ].map(([s, v]) => (
            <b className={v ? "passed" : "failed"} key={String(s)}>
              {s} {v ? "passed" : "failed"}
            </b>
          ))}
        </div>
        {trial.adoption && (
          <p className="fine">
            Shorthand · {trial.adoption.items.filter((x) => x.accepted).length}{" "}
            valid / {trial.adoption.items.filter((x) => x.attempt).length}{" "}
            attempted ·{" "}
            {trial.adoption.items
              .filter((x) => x.attempt)
              .map(
                (x) =>
                  x.name + " L" + x.line + (x.accepted ? "" : " (invalid)"),
              )
              .join(", ") || "none"}
          </p>
        )}
        {trial.update && (
          <Tabs
            labels={["Original", "Updated"]}
            label="Renderer"
            value={preview}
            onChange={setPreview}
          />
        )}
        {updated ? (
          <p>{trial.update?.note}</p>
        ) : (
          <p>
            {trial.repairs > 0 ? trial.repairs + " local repairs. " : ""}
            {trial.issues
              ? "Browser findings · " + trial.issues.replaceAll(",", ", ")
              : !trial.pass
                ? trial.reason || "See the results CSV for the review."
                : ""}
          </p>
        )}
        <Tabs
          labels={["Preview", "Output", "Task", "System prompt"]}
          value={tab}
          onChange={choose}
          label="Evidence"
        />
        {tab === "Preview" ? (
          <>
            <iframe
              className="liveTrial"
              title="Rendered response"
              src={
                "./trial.html?" +
                (size === "mixed" || size === "sdk-v2" || size === "abc"
                  ? ""
                  : size === "sdk"
                    ? updated
                      ? ""
                      : "snapshot=v2&"
                    : updated
                      ? "snapshot=v2&"
                      : "snapshot=v1&") +
                "batch=" +
                size +
                "&id=" +
                trial.index
              }
            />
            <p className="fine">
              Local rendering with {updated ? "updated" : "archived"} rules at
              the current preview width. Use the replay to generate both
              original test sizes.
            </p>
          </>
        ) : (
          <Code
            text={
              tab === "Output"
                ? body
                : tab === "Task"
                  ? trial.format === "json-render"
                    ? q.jsonUser
                    : q.prompt
                  : batch.systems[trial.format]
            }
            label={tab}
          />
        )}
      </div>
    </dialog>
  );
}
function Trials({ data, size }: { data: Batch; size: string }) {
  const { formats, names } = comparison(
    size === "prompts",
    size.startsWith("sdk"),
    size === "abc",
    size === "mixed",
  );
  const count = data.summary.length;
  const [filter, query] = useState(""),
    [kind, setKind] = useState("All tasks"),
    [trial, select] = useState<Trial>();
  const cases = data.questions.filter((q) => {
    const rows = data.trials.filter((t) => t.brief === q.name);
    return (
      (q.name + " " + q.prompt).toLowerCase().includes(filter.toLowerCase()) &&
      (kind === "All tasks" ||
        rows.some((t) => (kind === "With failures" ? !t.pass : t.repairs > 0)))
    );
  });
  return (
    <>
      <div className="between filter">
        <label>
          <Search />
          <input
            type="search"
            aria-label="Search tasks"
            placeholder="Search tasks"
            value={filter}
            onChange={(e) => query(e.target.value)}
          />
        </label>
        <Tabs
          label="Task filter"
          labels={["All tasks", "With failures", "With repairs"]}
          value={kind}
          onChange={setKind}
        />
      </div>
      <div className="table trials">
        <table>
          <thead>
            <tr>
              <th>Task · {cases.length}</th>
              {names.slice(0, count).map((n) => (
                <th key={n}>{n}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cases.map((q) => (
              <tr key={q.name}>
                <td>
                  <strong>{q.name.slice(3)}</strong>
                  <small>{q.reqs} requirements</small>
                </td>
                {formats.slice(0, count).map((f, i) => (
                  <td key={f}>
                    {data.trials
                      .filter((t) => t.brief === q.name && t.format === f)
                      .map((t) => (
                        <button
                          key={t.index}
                          className={t.pass ? "passed" : "failed"}
                          onClick={() => select(t)}
                          aria-label={
                            q.name +
                            " " +
                            names[i] +
                            " run " +
                            t.repeat +
                            " " +
                            (t.pass ? "passed" : "failed")
                          }
                        >
                          {t.repeat}
                        </button>
                      ))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {cases.length === 0 && <p>No matching tasks.</p>}
      </div>
      {trial && (
        <Detail
          batch={data}
          trial={trial}
          size={size}
          close={() => select(undefined)}
        />
      )}
    </>
  );
}
function ReplayChanges({ data, sdk = false }: { data: Batch; sdk?: boolean }) {
  useEffect(() => {
    if (location.hash === "#display-fixes")
      document.getElementById("display-fixes")?.scrollIntoView();
  }, []);
  const [trial, select] = useState<Trial>();
  const { formats, names } = comparison(true, sdk);
  return (
    <section id="display-fixes" className="method">
      <h2>What changed after the renderer fixes?</h2>
      <p>
        We replayed the same {data.trials.length} saved answers with updated{" "}
        {sdk ? "headers, charts and controls" : "labels and recovery rules"}. No
        prompts were resubmitted. The charts above retain the original scores.
        Choose a response number below to compare both renderers.
      </p>
      <div className="table replayDiff">
        <table>
          <thead>
            <tr>
              <th>Prompt</th>
              <th>Original</th>
              <th>Updated</th>
              <th>All 4 before → after</th>
              <th>Reviewed responses</th>
            </tr>
          </thead>
          <tbody>
            {formats.map((format, i) => {
              const rows = data.trials.filter((t) => t.format === format);
              const original = data.summary.find((s) => s.format === format)!;
              const passes = rows.filter((t) => t.update?.pass ?? t.pass);
              const all = data.questions.filter(
                (q) => passes.filter((t) => t.brief === q.name).length === 4,
              ).length;
              return (
                <tr key={format}>
                  <td>{names[i]}</td>
                  <td>
                    {original.pass}/{rows.length}
                  </td>
                  <td>
                    {passes.length}/{rows.length} (
                    {((100 * passes.length) / rows.length).toFixed(1)}%)
                  </td>
                  <td>
                    {original.all4} → {all}
                  </td>
                  <td>
                    {rows.some((t) => t.update)
                      ? rows
                          .filter((t) => t.update)
                          .map((t) => (
                            <button
                              key={t.index}
                              className={
                                t.pass && t.update?.pass
                                  ? "unchanged"
                                  : t.update?.pass
                                    ? "passed"
                                    : "failed"
                              }
                              onClick={() => select(t)}
                              aria-label={"Compare response " + t.index}
                            >
                              {t.index}
                            </button>
                          ))
                      : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="fine">
        Green indicates a recovered task. Red means a requirement is still
        missing.{" "}
        {sdk
          ? "Grey indicates an unchanged score. Response 176 had a missing column that the original review overlooked. Forecasts 218 and 353 now fail because the prior view dropped extra values. The replay measures rendering changes only."
          : "See the SDK prompts tab for the separate generation study."}
      </p>
      <Code
        text={
          sdk
            ? "npm run benchmark:sdk:fixed"
            : "npm run benchmark:prompts:fixed"
        }
        label="Offline replay"
      />
      {trial && (
        <Detail
          trial={trial}
          batch={data}
          size={sdk ? "sdk" : "prompts"}
          close={() => select(undefined)}
        />
      )}
    </section>
  );
}
function Adoption({ data }: { data: Batch }) {
  const { data: old } = useBatch("sdk");
  const { formats, names } = comparison(false, true);
  const percent = (n: number, total: number) =>
    total
      ? n + "/" + total + " (" + ((100 * n) / total).toFixed(1) + "%)"
      : "—";
  return (
    <section className="method">
      <h2>How often did the model use shorthand?</h2>
      <p>
        One response counts once if at least one shorthand expression parses
        independently without recovery. The component counts use only tags with
        an available shorthand. A valid expression can be part of a failed
        response.
      </p>
      <div className="table">
        <table>
          <thead>
            <tr>
              {[
                "Prompt",
                "Any attempt",
                "Valid shorthand",
                "Valid tags / eligible",
                "Old task passes",
                "Old answers replayed",
                "New task passes",
              ].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {formats.map((f, i) => {
              const now = data.trials.filter((x) => x.format === f),
                was = old?.trials.filter((x) => x.format === f);
              const tags = now.flatMap((t) => t.adoption?.items ?? []);
              const count = (field: "attempt" | "accepted") =>
                now.filter((t) => t.adoption?.items.some((a) => a[field]))
                  .length;
              return (
                <tr key={f}>
                  <td>{names[i]}</td>
                  <td>{percent(count("attempt"), now.length)}</td>
                  <td>{percent(count("accepted"), now.length)}</td>
                  <td>
                    {percent(
                      tags.filter((t) => t.accepted).length,
                      tags.length,
                    )}
                  </td>
                  <td>
                    {was
                      ? percent(was.filter((t) => t.pass).length, was.length)
                      : "—"}
                  </td>
                  <td>
                    {was
                      ? percent(
                          was.filter((t) => t.update?.pass ?? t.pass).length,
                          was.length,
                        )
                      : "—"}
                  </td>
                  <td>
                    {percent(now.filter((t) => t.pass).length, now.length)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="fine">
        Old answers replayed uses the same output with the renderer fixes. New
        task passes use fresh model output. Open a response to inspect syntax
        and source lines.
      </p>
    </section>
  );
}
export function Benchmarks() {
  const [batch, change] = useState(() =>
    new URLSearchParams(location.search).get("study") === "mixed"
      ? "Markdown + UI"
      : new URLSearchParams(location.search).get("study") === "abc"
        ? "A/B/C"
        : new URLSearchParams(location.search).get("study") === "sdk-v2"
          ? "Shorthand"
          : new URLSearchParams(location.search).get("study") === "sdk"
            ? "SDK prompts"
            : new URLSearchParams(location.search).get("study") === "prompts"
              ? "5 prompts"
              : "5 frameworks",
  );
  const mixed = batch === "Markdown + UI";
  const abc = batch === "A/B/C";
  const fresh = batch === "Shorthand";
  const sdk = fresh || batch === "SDK prompts";
  const study = batch === "5 prompts";
  const { formats, names } = comparison(study, sdk, abc, mixed);
  const size = mixed
    ? "mixed"
    : abc
      ? "abc"
      : fresh
        ? "sdk-v2"
        : sdk
          ? "sdk"
          : study
            ? "prompts"
            : batch === "5 frameworks"
              ? "920"
              : batch === "3 frameworks"
                ? "552"
                : "138";
  const { data: batchData, error } = useBatch(size);
  const data =
    batchData &&
    batchData.batch === size &&
    "sdk-compact" in batchData.systems === sdk &&
    "full" in batchData.systems === study
      ? batchData
      : undefined;
  return (
    <div className="wrap page">
      <div className="between reportBrand">
        <b>Intelligent UI / Historical runs</b>
        <a href="./v1/">Benchmark v1.0 · Five frameworks →</a>
        <a href="./everyday.html">Everyday display · Markdown First →</a>
        <a href="#replay">Reproduce locally ↓</a>
      </div>
      <div className="eyebrow">GPT-6 Luna · Display mode</div>
      <div className="between">
        <h1>Benchmarks</h1>
        <Tabs
          labels={[
            "5 frameworks",
            "Markdown + UI",
            "A/B/C",
            "Shorthand",
            "SDK prompts",
            "5 prompts",
            "3 frameworks",
            "Single run",
          ]}
          label="Benchmark run"
          value={batch}
          onChange={(next) => {
            change(next);
            const url = new URL(location.href);
            if (url.hash === "#display-fixes") url.hash = "";
            if (next === "Markdown + UI")
              url.searchParams.set("study", "mixed");
            else if (next === "A/B/C") url.searchParams.set("study", "abc");
            else if (next === "Shorthand")
              url.searchParams.set("study", "sdk-v2");
            else if (next === "SDK prompts")
              url.searchParams.set("study", "sdk");
            else if (next === "5 prompts")
              url.searchParams.set("study", "prompts");
            else url.searchParams.delete("study");
            history.replaceState(null, "", url);
          }}
        />
      </div>
      <p>
        46 tasks from{" "}
        <a href="https://github.com/thesysdev/generative-ui-bench">
          Generative UI Bench
        </a>
        .{" "}
        {mixed ? (
          <>
            A uses 184 historical answers. The new default adds 184 answers with
            the same 70 components and four runs per task. Both use the same
            renderer. Repairing spaced tags recovered two standup screens in the
            replay. The UI-only check flags surrounding text in 173 new answers.
            Task pass allows readable Markdown.{" "}
            <a href="./daily.html">
              Explore the separate 60 single-turn chat replies →
            </a>
          </>
        ) : abc ? (
          "One frozen Display renderer. A and B replay 368 archived SDK Minimal responses. C adds 184 new English responses, with one recommended syntax per component."
        ) : fresh ? (
          "368 new responses, 70 components, four attempts per English task. Both prompts support shorthand."
        ) : sdk ? (
          <>
            Two English SDK prompts, the same 70 components, four attempts per
            task and 368 saved answers.{" "}
            <a href="#display-fixes">Compare renderer fixes ↓</a>
          </>
        ) : study ? (
          <>
            Five system prompts, one Intelligent UI Display renderer, 70
            components and four attempts per task. 920 responses.{" "}
            <a href="#display-fixes">Compare renderer fixes ↓</a>
          </>
        ) : (
          (size === "920" ? "Five" : "Three") +
          " renderers, the same 70 component views, " +
          size +
          " archived responses."
        )}
      </p>
      {data ? (
        <>
          <Charts data={data} />
          <div className="table">
            <table>
              <thead>
                <tr>
                  {[
                    sdk || study || abc || mixed ? "Prompt" : "Framework",
                    mixed ? "UI-only" : "Strict",
                    "Browser",
                    "Task pass",
                    ...(size !== "138" ? ["4/4 passes"] : []),
                    "System / call",
                    "Input / call",
                    "Output / call",
                    "Total / call",
                    "Input",
                    "Cached",
                    "Output",
                    "Total",
                    "First text",
                    "Mean time",
                    "P95 total",
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {formats.slice(0, data.summary.length).map((f, i) => {
                  const s = data.summary.find((s) => s.format === f)!;
                  return (
                    <tr key={f}>
                      <td>
                        <b>{names[i]}</b>
                      </td>
                      <td>
                        {s.structural}/{s.n}
                      </td>
                      <td>
                        {s.clean}/{s.n}
                      </td>
                      <td>
                        {s.pass}/{s.n}
                      </td>
                      {size !== "138" && <td>{s.all4}/46</td>}
                      <td>
                        <b>{num(data.systemTokens[f])}</b>
                      </td>
                      <td>{num(Math.round(s.input / s.n))}</td>
                      <td>{num(Math.round(s.output / s.n))}</td>
                      <td>{num(Math.round((s.input + s.output) / s.n))}</td>
                      <td>{num(s.input)}</td>
                      <td>{num(s.cached)}</td>
                      <td>{num(s.output)}</td>
                      <td>{num(s.input + s.output)}</td>
                      <td>{s.meanFirstMs} ms</td>
                      <td>{time(s.meanTotalMs)}</td>
                      <td>{time(s.p95ms)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p>{error ? "Results unavailable." : "Loading…"}</p>
      )}
      <p className="fine">
        System / call counts the system message body with o200k_base. API input
        already includes this text, user input, formatting and cached tokens. Do
        not add the columns together. Timings cover generation only. Charts show
        mean tokens and mean latency per request.
      </p>
      {fresh && data && <Adoption data={data} />}
      {abc && data && (
        <section className="method">
          <h2>How much shorthand did the model use?</h2>
          <p>
            Count an answer once if at least one shorthand subtree parses
            independently without recovery. Sampled controls are tested locally.
            Timing and usage are from the original generations, taken at
            different times.
          </p>
          <div className="table">
            <table>
              <thead>
                <tr>
                  {[
                    "Prompt",
                    "Valid use / responses",
                    "Usable table shorthand",
                    "Usable form shorthand",
                    "Usable button groups",
                    "Usable selects",
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {formats.map((f, i) => {
                  const rows = data.trials.filter((t) => t.format === f);
                  const n = rows.filter((t) =>
                    t.adoption?.items.some((x) => x.accepted),
                  ).length;
                  const tags = rows.flatMap((t) => t.adoption?.items ?? []);
                  return (
                    <tr key={f}>
                      <td>{names[i]}</td>
                      <td>
                        {n}/{rows.length} (
                        {((100 * n) / rows.length).toFixed(1)}%)
                      </td>
                      {["Table", "Form", "Buttons", "Select"].map((name) => (
                        <td key={name}>
                          {
                            tags.filter((x) => x.name === name && x.accepted)
                              .length
                          }
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="fine">
            A used typed signatures. B advertised both nested and short forms. C
            shows a single recommended spelling for each component, including
            composed forms and short button groups. Other legal forms remain
            supported.
          </p>
        </section>
      )}
      {(sdk || abc || mixed) && data && (
        <section className="method">
          <h2>How often did the same task pass?</h2>
          <p>
            Each row counts 46 tasks by the number of successful attempts.
            Tokens per pass include the cost in tokens of failed attempts.
          </p>
          <div className="table">
            <table>
              <thead>
                <tr>
                  {[
                    "Prompt",
                    "0/4",
                    "1/4",
                    "2/4",
                    "3/4",
                    "4/4",
                    "Tokens per pass",
                  ].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.summary.map((s) => {
                  const wins = data.questions.map(
                    (q) =>
                      data.trials.filter(
                        (t) =>
                          t.format === s.format && t.brief === q.name && t.pass,
                      ).length,
                  );
                  return (
                    <tr key={s.format}>
                      <td>
                        <b>{names[formats.indexOf(s.format)]}</b>
                      </td>
                      {[0, 1, 2, 3, 4].map((n) => (
                        <td key={n}>{wins.filter((v) => v === n).length}</td>
                      ))}
                      <td>
                        {s.pass
                          ? num(Math.round((s.input + s.output) / s.pass))
                          : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!fresh && !abc && !mixed && (
            <p className="fine">
              One SDK Minimal response mixed languages and failed the English
              requirement. Look for the university overview in run 2. For a
              Compact failure, inspect the newsletter in run 1. Its description
              is inside a CardHeader and never appears on screen.
            </p>
          )}
        </section>
      )}
      {!fresh && (sdk || study) && data && (
        <ReplayChanges key={size} sdk={sdk} data={data} />
      )}
      <section id="method" className="method">
        <h2>How we scored each response</h2>
        <p>
          Strict checks cover syntax, structure and deterministic assertions.
          Browser checks use each framework’s React renderer with shared
          shadcn/ui views, at 1100 and 390 px. A task passes when both views
          clear the browser checks and the visible content meets the brief. A
          sample of buttons was checked for local feedback.
        </p>
        {study && (
          <p>
            Full uses the original component descriptions and both examples.
            Compact removes the descriptions. Minimal also removes both
            examples. SDK Minimal and Names Only used the archived SDK’s minimal
            and compact settings with the same 70 components, a short example
            and English instructions. The latter two change syntax guidance as
            well as length. Each attempt uses the original English task. Four
            passes means that the task succeeded on every attempt.
          </p>
        )}
        {sdk && (
          <p>
            SDK Minimal gives typed signatures. SDK Compact lists required prop
            names. Both prompts use the same instructions and example. Each
            prompt went first twice per task. The 4/4 column counts tasks that
            passed on every attempt. These responses were generated
            independently for each study.
          </p>
        )}
        {size === "920" && (
          <p>
            OpenUI Lang uses the official library prompt generator. A2UI uses a
            static v1.0 catalog and two JSONL messages. Its prompt did not
            explicitly prohibit hyphens in component IDs. The official processor
            rejects these IDs. Changing only IDs and references in an offline
            copy raised browser passes from 121 to 171 of 184. The original task
            scores are unchanged.
          </p>
        )}
        <p>
          These are project-run results. We tuned Display using errors from
          these tasks and enabled its local repairs.
          {!abc &&
            !mixed &&
            !study &&
            !sdk &&
            "The json-render integration uses its stream compiler without a separate autoFixSpec pass."}{" "}
          The assistant involved in development reviewed the requirements. These
          results do not establish general performance or verify backend
          actions.
        </p>
        <a className="inline" href="#replay">
          Reproduce the experiment <ArrowDown />
        </a>
      </section>
      <section id="replay">
        <h2>Replay without a key</h2>
        <p>
          From the source checkout, run the commands below. The replay
          regenerates the desktop and mobile screenshots and checks every result
          against the saved reviews. It makes no model requests.
        </p>
        <Code
          text={
            mixed
              ? replay + " mixed\nnode replay.mjs daily"
              : abc
                ? replay + " abc"
                : fresh
                  ? replay + " sdk-v2"
                  : sdk
                    ? replay + " sdk"
                    : study
                      ? replay + " prompts"
                      : replay
          }
          label="Terminal · Node 24"
        />
        <div className="downloads">
          {mixed && (
            <>
              <a href="./daily.html">Chat report</a>
              <a href="./daily-results.csv" download>
                Chat CSV
              </a>
              <a href="./archive-daily.json.gz" download>
                Chat archive
              </a>
            </>
          )}
          {abc && (
            <a href="./abc-adoption.csv" download>
              Shorthand CSV
            </a>
          )}
          {fresh && (
            <a href="./sdk-comparison.csv" download>
              Paired comparison CSV
            </a>
          )}
          <a href={"./" + size + "-summary.csv"} download>
            Summary CSV
          </a>
          <a href={"./" + size + "-results.csv"} download>
            Results CSV
          </a>
          <a href={"./archive-" + size + ".json.gz"} download>
            Raw data · {abc ? 552 : sdk || mixed ? 368 : study ? "920" : size}{" "}
            runs
          </a>
          <a href="./SHA256SUMS.txt">Checksums</a>
        </div>
      </section>
      <h2>Inspect the responses</h2>
      <p>
        Select a run number to inspect the exact prompt, output and usage. Green
        indicates a pass and red indicates a failure.
      </p>
      {data && <Trials key={size} data={data} size={size} />}
      <p className="fine">
        Tasks and catalog by Thesys Inc. under{" "}
        <a href="./LICENSE-DATA.md">CC BY 4.0</a>. This adaptation adds
        comparison prompts, rendering checks and scores. The recorded model
        output and review data retain their original language.
      </p>
    </div>
  );
}
