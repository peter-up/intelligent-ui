import type { RenderMode } from "@intelligent-ui/react/protocol";
import { PromptPanel } from "./PromptPanel";
import { useState } from "react";
import { Copy, Play, X } from "lucide-react";
import { copy } from "./storage";
import type { Inspect } from "./threads";
export function Studio({
  data,
  close,
  submit,
}: {
  data: Inspect;
  close: () => void;
  submit: (q: string, s: string, mode: RenderMode) => void;
}) {
  const [mode, setMode] = useState<RenderMode>(data.turn.mode ?? "interactive");
  const display = data.turn.mode === "display";
  const [source, set] = useState(data.source),
    [tab, choose] = useState(data.showPrompt ? 1 : 0);
  const content = [
    source,
    undefined,
    data.p?.code,
    JSON.stringify(data.p?.constants, null, 2),
    JSON.stringify(data.state, null, 2),
    data.p?.fallbackMarkdown,
    JSON.stringify(
      {
        mode: data.turn.mode ?? "interactive",
        compiled: !!data.p,
        latestUpdate: data.metrics,
        components: data.p?.requiredComponents,
        recoveryDiagnostics: data.diagnostics ?? data.p?.recoveryDiagnostics,
        normalizationRepairs: data.repairs ?? [],
      },
      null,
      2,
    ),
  ];
  return (
    <section className="modal studio">
      <div className="bar">
        <strong>Intelligent UI</strong>
        <button aria-label="关闭" onClick={close}>
          <X />
        </button>
      </div>
      <nav className="segments">
        {[
          "源码",
          "Prompt",
          "编译结果",
          "常量池",
          "状态",
          "Markdown",
          "诊断",
        ].map((t, i) => (
          <button
            key={i}
            aria-pressed={tab === i}
            disabled={i > 1 && !data.p && !(display && i === 6)}
            onClick={() => choose(i)}
          >
            {t}
          </button>
        ))}
      </nav>
      {tab === 1 ? (
        <PromptPanel
          mode={data.turn.id === "custom" ? mode : data.turn.mode}
          request={data.turn.example ? null : data.turn.modelRequest}
        />
      ) : (
        <>
          <textarea
            aria-label="源码编辑器"
            value={content[tab] ?? ""}
            readOnly={tab !== 0}
            spellCheck={false}
            onChange={(e) => set(e.target.value)}
          />
          <div className="bar">
            <button onClick={() => copy(content[tab] ?? "")}>
              <Copy />
              复制
            </button>
            <select
              className="render-mode"
              aria-label="运行模式"
              value={mode}
              onChange={(e) => setMode(e.target.value as RenderMode)}
            >
              <option value="interactive">交互</option>
              <option value="display">纯展示</option>
            </select>
            <button
              className="action"
              disabled={!source.trim()}
              onClick={() => submit(data.turn.question, source, mode)}
            >
              <Play />
              在新对话运行
            </button>
          </div>
        </>
      )}
    </section>
  );
}
