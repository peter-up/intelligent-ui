import { useEffect, useState, useRef } from "react";
import {
  CodeXml,
  Monitor,
  Smartphone,
  RotateCcw,
  Play,
  Square,
  MessageSquare,
  PanelRight,
} from "lucide-react";
import {
  Display,
  ShadcnProvider,
  UIProvider,
  Renderer,
  useUIStream,
  type Repair,
} from "@intelligent-ui/react";
import {
  standardContracts,
  standardNames,
} from "@intelligent-ui/react/protocol";
import { portfolio } from "./portfolio";
import { Tabs, CopyButton } from "./shared";
import { samples } from "./samples";

import { opened, presets } from "./examples";
export type EditorInput = { source: string; interactive: boolean };
function get(name: string) {
  return presets[name] ?? { name, source: samples[name] ?? portfolio };
}
function Interactive({
  source,
  report,
}: {
  source: string;
  report: (message: string) => void;
}) {
  const result = useUIStream(source, {
    mode: "interactive",
    components: opened,
    connect: async (signal) => {
      const { createUIResponse } =
        await import("../../../packages/react/src/server/stream");
      return createUIResponse([source], { components: opened, signal });
    },
  });
  useEffect(() => {
    if (result.frame) report("State · " + JSON.stringify(result.frame.state));
  }, [result.frame, report]);
  if (result.error)
    return (
      <p role="alert">Check your interactive expression. {result.error}</p>
    );
  return result.frame ? (
    <Renderer tree={result.frame.tree} send={result.send} components={opened} />
  ) : (
    <p>Starting sandbox…</p>
  );
}
export default function Playground({
  initial,
  answer,
}: {
  initial?: string;
  answer?: EditorInput;
}) {
  const highlight = useRef<HTMLPreElement>(null);
  const key =
    initial &&
    (Object.hasOwn(presets, initial) || Object.hasOwn(samples, initial))
      ? initial
      : "portfolio";
  const [id, setId] = useState(answer ? "answer" : key);
  const [draft, edit] = useState(answer?.source ?? get(key).source),
    [view, setView] = useState("Desktop"),
    [theme, style] = useState("Default");
  const [running, run] = useState(false),
    [pos, position] = useState(0),
    [revision, setRevision] = useState(0);
  const [mode, switchMode] = useState(
    (answer?.interactive ?? get(key).interactive) ? "Interactive" : "Display",
  );
  const [message, report] = useState(""),
    [repairs, setRepairs] = useState<readonly Repair[]>([]),
    [code, commit] = useState(draft),
    [strict, toggle] = useState(false);
  const displayed = running ? draft.slice(0, pos) : draft;
  function clear() {
    run(false);
    report("");
    setRepairs([]);
    setRevision((n) => n + 1);
  }
  function pick(value: string) {
    clear();
    setId(value);
    const entry = value === "answer" && answer ? answer : get(value);
    edit(entry.source);
    commit(entry.source);
    switchMode(entry.interactive ? "Interactive" : "Display");
    toggle(false);
  }
  useEffect(() => {
    if (!running) return;
    if (pos >= draft.length) {
      run(false);
      return;
    }
    const timer = window.setTimeout(
      () => position((n) => n + Math.max(4, Math.ceil(draft.length / 65))),
      35,
    );
    return () => clearTimeout(timer);
  }, [running, pos, draft]);
  const interactive = mode === "Interactive";
  const custom = theme === "Custom";
  return (
    <div className="wrap playground">
      <h1 className="srOnly">Playground</h1>
      <div className="workbench">
        <div className="workTools">
          <label>
            <span>Example</span>
            <select value={id} onChange={(e) => pick(e.target.value)}>
              {answer && <option value="answer">Chat response</option>}
              <optgroup label="Featured">
                {Object.entries(presets).map(([k, c]) => (
                  <option key={k} value={k}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="70 standard components">
                {[...standardNames].sort().map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
          <Tabs
            label="Rendering mode"
            labels={["Display", "Interactive"]}
            value={mode}
            onChange={(next) => {
              clear();
              switchMode(next);
              commit(draft);
            }}
          />
          <div className="spacer" />
          <button
            className="plain"
            aria-label="Reset"
            title="Reset"
            onClick={() => pick(id)}
          >
            <RotateCcw />
            Reset
          </button>
          <button
            className="btn strong"
            disabled={!draft.trim()}
            onClick={() => {
              if (running) {
                run(false);
                return;
              }
              clear();
              if (interactive) commit(draft);
              else {
                position(0);
                run(true);
              }
            }}
          >
            {running ? <Square /> : <Play />}
            {interactive ? "Run" : running ? "Stop" : "Replay stream"}
          </button>
        </div>
        <div className="panes">
          <div className="editor">
            <div className="bar">
              <CodeXml /> {interactive ? "Interactive DIL" : "Display source"}
              <CopyButton text={draft} />
            </div>
            <div className="editorBody">
              <pre aria-hidden="true" ref={highlight}>
                {draft
                  .split(
                    /("[^"\n]*"|<\/?[A-Za-z][\w-]*|[a-zA-Z]+(?==)|\{[^{}\n]*\}|\/?>)/g,
                  )
                  .map((token, i) =>
                    i % 2 ? (
                      <span
                        key={i}
                        className={
                          token.startsWith('"')
                            ? "string"
                            : token.startsWith("{")
                              ? "expression"
                              : token.startsWith("<") || token.endsWith(">")
                                ? "tag"
                                : "attr"
                        }
                      >
                        {token}
                      </span>
                    ) : (
                      token
                    ),
                  )}
                {"\n"}
              </pre>
              <textarea
                onScroll={(e) => {
                  if (highlight.current)
                    highlight.current.scrollTop = e.currentTarget.scrollTop;
                }}
                aria-label="Response source"
                spellCheck={false}
                value={draft}
                maxLength={20000}
                onChange={(e) => {
                  report("");
                  run(false);
                  edit(e.target.value);
                }}
              />
            </div>
            <div className="status">
              {interactive ? (
                draft === code ? (
                  "Running locally"
                ) : (
                  "Press Run to apply edits"
                )
              ) : (
                <label>
                  <input
                    type="checkbox"
                    checked={strict}
                    onChange={(e) => toggle(e.target.checked)}
                  />{" "}
                  Strict validation
                </label>
              )}
              <span>{draft.length} chars</span>
            </div>
          </div>
          <div className="preview">
            <div className="bar">
              <PanelRight />
              Preview
              <div className="spacer" />
              <Tabs
                label="UI adapter"
                value={theme}
                labels={["Default", "Custom"]}
                onChange={style}
              />
              <div className="sizes">
                {[Monitor, Smartphone].map((Icon, i) => (
                  <button
                    key={i}
                    aria-label={i ? "Mobile" : "Desktop"}
                    aria-pressed={view === (i ? "Mobile" : "Desktop")}
                    onClick={() => setView(i ? "Mobile" : "Desktop")}
                  >
                    <Icon />
                  </button>
                ))}
              </div>
            </div>
            <div className="stage">
              <div
                className={
                  "paper " +
                  (view === "Mobile" ? "phone " : "") +
                  (custom ? "brandTheme" : "")
                }
              >
                <UIProvider
                  views={
                    custom
                      ? {
                          Shipment: ({ props }) => (
                            <div className="alternate">
                              <b>{String(props.status)}</b>
                              <span>{String(props.city)}</span>
                            </div>
                          ),
                          Badge: ({ props }) => (
                            <mark>{String(props.text)}</mark>
                          ),
                        }
                      : undefined
                  }
                >
                  <ShadcnProvider
                    locale="en"
                    onAction={(e) =>
                      report(
                        e.type +
                          " · " +
                          e.component +
                          " · " +
                          e.name +
                          " " +
                          JSON.stringify(e.value),
                      )
                    }
                    resolveImage={(url) =>
                      url === "/sky.webp" || url === "/ridge.webp"
                        ? "." + url
                        : undefined
                    }
                  >
                    {interactive ? (
                      <Interactive
                        key={revision}
                        source={code}
                        report={report}
                      />
                    ) : (
                      <Display
                        key={revision}
                        components={opened}
                        strict={strict}
                        source={displayed}
                        streaming={running}
                        onRepairs={setRepairs}
                        onDiagnostics={(e) =>
                          report(
                            "Invalid component or attributes · " + e.length,
                          )
                        }
                        fallback={
                          <p role="alert">
                            Invalid response. Check component names, attributes
                            and closing tags.
                          </p>
                        }
                      />
                    )}
                  </ShadcnProvider>
                </UIProvider>
              </div>
            </div>
            <div className="status" aria-live="polite">
              {message ||
                (running
                  ? "Streaming…"
                  : repairs.length
                    ? repairs.length + " local repairs"
                    : interactive
                      ? "Ready"
                      : "Local preview")}
            </div>
          </div>
        </div>
      </div>
      {!!repairs.length && !interactive && (
        <details open className="issues">
          <summary>Repair log · {repairs.length}</summary>
          {repairs.map((r, i) => (
            <p key={i}>
              Line {r.line} · {r.component}.{r.field} · {r.before} → {r.after}
            </p>
          ))}
        </details>
      )}
      <div className="between bottom">
        <span>
          {standardContracts
            .find((c) => c.name === id)
            ?.description.split(" Nested")[0] ??
            "Edit the source or switch between Default and Custom views."}
        </span>
        <a href="#/chat" className="inline">
          <MessageSquare /> Try the chat demo
        </a>
      </div>
    </div>
  );
}
