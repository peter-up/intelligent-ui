import { demoActions } from "../../../../packages/react/src/display/actions";
import { Component, useState, useMemo, type ReactNode } from "react";
import {
  CodeXml,
  Copy,
  Play,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import type { Frame } from "@intelligent-ui/react/protocol";
import { ShadcnProvider, Renderer } from "@intelligent-ui/react";
import { Prose } from "../../../../packages/react/src/renderer/LazyProse";
import { load, save, toast, copy } from "./storage";
import type { Turn, Inspect } from "./threads";
import { handleCopy, useAnswer } from "./useAnswer";
export class Boundary extends Component<
  { children: ReactNode; fallback: string },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <Prose>{this.props.fallback}</Prose>
    ) : (
      this.props.children
    );
  }
}
export function Answer({
  turn,
  history,
  inspect,
  suggest,
  complete,
  stopRef,
}: {
  turn: Turn;
  suggest: (text: string) => void;
  history: Turn[];
  inspect: (i: Inspect) => void;
  complete: (t: Turn, s: string) => void;
  stopRef: React.RefObject<() => void>;
}) {
  const actions = useMemo(
    () =>
      turn.mode === "display"
        ? {
            suggest: demoActions.suggest.handle(suggest),
            copy: demoActions.copy.handle(handleCopy),
          }
        : undefined,
    [turn.mode, suggest],
  );
  const [vote, rate] = useState(load(turn.id + "vote", 0));
  const { frame, busy, error, inspection, send, replay, version } = useAnswer(
    turn,
    history,
    complete,
    stopRef,
  );
  return (
    <article data-mode={turn.mode ?? "interactive"}>
      <div className="question">{turn.question}</div>
      {frame ? (
        <Boundary
          key={version.run}
          fallback={inspection.p?.fallbackMarkdown ?? ""}
        >
          <ShadcnProvider
            onAction={(action) => {
              if (
                action.type === "click" &&
                action.component === "FollowUpItem"
              )
                suggest(String(action.value));
              else if (
                action.type === "click" &&
                (turn.profile === "basic" || turn.profile === "enhanced") &&
                action.component === "Button" &&
                Array.isArray(action.value) &&
                action.value[0] === "suggest" &&
                typeof action.value[1] === "string"
              )
                suggest(action.value[1]);
              else if (action.type !== "change")
                toast("本地演示 · " + (action.name || action.component));
            }}
          >
            <Renderer tree={frame.tree} send={send} actions={actions} />
          </ShadcnProvider>
        </Boundary>
      ) : busy ? (
        <div className="waiting" />
      ) : null}
      {error && (
        <div className="error">
          {error}
          {!frame && (
            <Prose>{inspection.p?.fallbackMarkdown ?? inspection.source}</Prose>
          )}
        </div>
      )}
      {!busy && (
        <div className="actions">
          <button
            aria-label="复制回答"
            title="复制回答"
            onClick={() => copy(documentText(frame) || inspection.source)}
          >
            <Copy />
          </button>
          {[1, -1].map((n) => (
            <button
              key={n}
              aria-pressed={vote === n}
              aria-label={n === 1 ? "有帮助" : "没有帮助"}
              title={n === 1 ? "有帮助" : "没有帮助"}
              onClick={() => {
                const v = vote === n ? 0 : n;
                rate(v);
                save(turn.id + "vote", v);
                toast(v ? "反馈已记录在本机" : "已撤销反馈");
              }}
            >
              {n === 1 ? <ThumbsUp /> : <ThumbsDown />}
            </button>
          ))}
          <button
            aria-label="流式重播"
            title="流式重播"
            onClick={() => replay(true)}
          >
            <Play />
          </button>
          {turn.mode !== "display" && (
            <button
              aria-label="重置状态"
              title="重置状态"
              onClick={() => replay(false)}
            >
              <RotateCcw />
            </button>
          )}
          {turn.mode === "display" && (
            <small className="mode">
              {turn.profile === "basic"
                ? "基础展示"
                : turn.profile === "enhanced"
                  ? "增强展示"
                  : "纯展示"}
            </small>
          )}
          <button
            aria-label="查看源码"
            title="查看源码、Prompt、编译产物和状态"
            onClick={() => inspect({ ...inspection })}
          >
            <CodeXml />
          </button>
          {inspection.turn.modelRequest && (
            <button
              className="mode"
              aria-label="查看本轮 Prompt"
              onClick={() => inspect({ ...inspection, showPrompt: true })}
            >
              Prompt
            </button>
          )}
          {turn.example === "billing" && (
            <button
              className="mode"
              onClick={() => replay(false, !version.captured)}
            >
              {version.captured ? "切换到本地编译" : "回放原编译产物"}
            </button>
          )}
        </div>
      )}
    </article>
  );
}
function documentText(frame?: Frame) {
  function text(t: Frame["tree"]): string {
    return t
      .map((x) =>
        typeof x === "string"
          ? x
          : text(x.children) || String(x.props.value ?? ""),
      )
      .join(" ");
  }
  return frame && text(frame.tree);
}
