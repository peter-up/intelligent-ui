import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft,
  Boxes,
  Check,
  ChevronRight,
  CodeXml,
  Copy,
  Monitor,
  Play,
  RotateCcw,
  Search,
} from "lucide-react";
import {
  publicComponents,
  subscribe,
  type ComponentEntry,
} from "@intelligent-ui/react/components";
import { reference, signature } from "@intelligent-ui/react/components";
import { ShadcnProvider, Renderer, useUIStream } from "@intelligent-ui/react";
import { transmit } from "./api";
import { PromptPanel } from "./PromptPanel";
import { Boundary } from "./Answer";

export function Playground({ name }: { name: string }) {
  const [prompt, setPrompt] = useState(false);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setPrompt(false);
    }
    if (prompt) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prompt]);
  const entries = useSyncExternalStore(subscribe, publicComponents);
  const selected =
    entries.find((e) => e.name === name) ??
    entries.find((e) => e.name === "rating") ??
    entries[0];
  const [query, setQuery] = useState("");
  const filter = query.trim().toLowerCase();
  const results = entries.filter((e) =>
    [e.category, e.name, e.description]
      .join(" ")
      .toLowerCase()
      .includes(filter),
  );
  const categories = [...new Set(results.map((e) => e.category))].sort(
    (a, b) => Number(b === "Inputs") - Number(a === "Inputs"),
  );
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [selected, query]);
  const change = (tag: string) => (location.hash = "playground/" + tag);
  if (!selected) return null;
  return (
    <div className="pg">
      <div className="pg-top">
        <a
          href={
            sessionStorage.getItem("pg-return")?.match(/^#[\w-]+$/)?.[0] ??
            "#stars"
          }
        >
          <ArrowLeft /> 返回对话
        </a>
        <strong>
          <Boxes /> 组件 Playground
        </strong>
        <div className="pg-tools">
          <span>{entries.length} 个组件</span>
          <button onClick={() => setPrompt(true)}>Prompt</button>
        </div>
      </div>
      {prompt && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPrompt(false);
          }}
        >
          <section
            className="modal studio"
            role="dialog"
            aria-label="Playground Prompt"
          >
            <div className="bar">
              <strong>Prompt</strong>
              <button onClick={() => setPrompt(false)}>关闭</button>
            </div>
            <PromptPanel request={null} />
          </section>
        </div>
      )}
      <div className="pg-layout">
        <div className="pg-library">
          <label>
            <Search />
            <input
              aria-label="搜索组件"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索组件"
            />
          </label>
          <div className="pg-items" ref={list}>
            {!results.length && <p>没有匹配的组件</p>}
            {categories.map((group) => (
              <section key={group}>
                <h3>{group}</h3>
                {results
                  .filter((e) => e.category === group)
                  .map((e) => (
                    <button
                      key={e.name}
                      aria-current={e === selected ? "page" : undefined}
                      onClick={() => change(e.name)}
                    >
                      {e.name}
                      {e === selected && <ChevronRight />}
                    </button>
                  ))}
              </section>
            ))}
          </div>
        </div>
        <div className="pg-mobile">
          <select
            className="field"
            aria-label="选择组件"
            value={selected.name}
            onChange={(e) => change(e.target.value)}
          >
            {entries.map((e) => (
              <option key={e.name} value={e.name}>
                {e.category} · {e.name}
              </option>
            ))}
          </select>
        </div>
        <Workbench entry={selected} key={selected.name} />
      </div>
    </div>
  );
}

function Workbench({ entry }: { entry: ComponentEntry }) {
  const [draft, edit] = useState(entry.example);
  const [version, run] = useState({ source: entry.example, id: 0 });
  const [copied, mark] = useState("");
  const { events, fields } = reference(entry);
  function execute(source: string) {
    if (!source.trim()) return;
    run((prev) => ({ source, id: prev.id + 1 }));
  }
  function reset() {
    edit(entry.example);
    execute(entry.example);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(draft);
      mark("已复制");
    } catch {
      mark("无法复制");
    }
    window.setTimeout(() => mark(""), 1600);
  }
  return (
    <div className="pg-scroll">
      <div className="pg-work">
        <div className="pg-heading">
          <div>
            <h1>{entry.name}</h1>
            <p>{entry.description}</p>
          </div>
          <button onClick={reset}>
            <RotateCcw />
            重置示例
          </button>
        </div>
        <div className="pg-columns">
          <Preview key={version.id} source={version.source} />
          <section className="pg-panel pg-editor">
            <div className="pg-bar">
              <strong>
                <CodeXml />
                DIL 源码
              </strong>
              <div>
                <button aria-label="复制源码" onClick={copy}>
                  {copied ? (
                    <>
                      <Check />
                      {copied}
                    </>
                  ) : (
                    <Copy />
                  )}
                </button>
                <button
                  className="action"
                  disabled={!draft.trim()}
                  onClick={() => execute(draft)}
                >
                  <Play />
                  运行
                </button>
              </div>
            </div>
            <textarea
              aria-label="示例源码"
              value={draft}
              onChange={(e) => edit(e.target.value)}
              spellCheck={false}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  execute(draft);
                }
              }}
            />
            <div className="pg-foot">
              <span>
                {version.source === draft ? "已同步" : "有未运行的修改"}
              </span>
              <span>⌘ / Ctrl + Enter</span>
            </div>
          </section>
        </div>
        <section className="pg-api">
          <h2>组件接口</h2>
          <div>
            <b>事件</b>
            <div>
              {events.length
                ? events.map((e) => <code key={e.name}>{signature(e)}</code>)
                : "无"}
            </div>
          </div>
          <div>
            <b>属性</b>
            <div>
              {fields.length
                ? fields.map((f) => (
                    <code key={f.name}>
                      {signature({ ...f, type: f.promptType ?? f.type })}
                    </code>
                  ))
                : "无"}
            </div>
          </div>
          <small>属性名后的 ? 表示可选。事件类型为回调接收的参数。</small>
        </section>
      </div>
    </div>
  );
}

function Preview({ source }: { source: string }) {
  const { frame, send, error, program, busy } = useUIStream("preview", {
    connect: (signal) =>
      transmit("/conversation", { source, stream: false }, signal),
  });
  const [action, setAction] = useState("");
  const diagnostics = program?.recoveryDiagnostics ?? [];
  return (
    <section className="pg-panel pg-preview">
      <div className="pg-bar">
        <strong>
          <Monitor />
          实时预览
        </strong>
        <small>
          {busy
            ? "运行中"
            : error
              ? "运行失败"
              : "第 " + (frame?.revision ?? 0) + " 帧"}
        </small>
      </div>
      <div className="pg-stage">
        {frame && (
          <Boundary fallback="组件渲染失败">
            <ShadcnProvider
              onAction={(a) => setAction(a.component + " · " + a.type)}
            >
              <Renderer tree={frame.tree} send={send} />
            </ShadcnProvider>
          </Boundary>
        )}
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {!!diagnostics.length && (
          <div className="error">{diagnostics.join("\n")}</div>
        )}
      </div>
      <div className="pg-state">
        <b>当前状态</b>
        {action && <small role="status">{action}</small>}
        <code>{JSON.stringify(frame?.state ?? {})}</code>
      </div>
    </section>
  );
}
