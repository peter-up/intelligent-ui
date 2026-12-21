import type { RenderMode } from "@intelligent-ui/react/protocol";
import { Plus, ArrowUp, Square } from "lucide-react";
import { examples } from "../examples";
export function Composer({
  mode,
  setMode,
  field,
  empty,
  working,
  input,
  edit,
  submit,
  add,
  stop,
}: {
  mode: RenderMode;
  setMode: (mode: RenderMode) => void;
  field: React.RefObject<HTMLTextAreaElement | null>;
  empty: boolean;
  working: boolean;
  input: string;
  edit: (text: string) => void;
  submit: (question: string) => void;
  add: () => void;
  stop: () => void;
}) {
  return (
    <footer className={empty ? "empty" : ""}>
      {empty && <h1>有什么可以帮忙的？</h1>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(input.trim());
        }}
      >
        <button
          type="button"
          title="添加内容"
          aria-label="添加内容"
          onClick={add}
        >
          <Plus />
        </button>
        <textarea
          rows={1}
          ref={field}
          aria-label="消息"
          value={input}
          placeholder="有问题，尽管问"
          onChange={(e) => edit(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              submit(input.trim());
            }
          }}
        />
        <select
          className="render-mode"
          aria-label="回答模式"
          disabled={working}
          value={mode}
          onChange={(e) => setMode(e.target.value as RenderMode)}
        >
          <option value="interactive">交互</option>
          <option value="display">纯展示</option>
        </select>
        {working ? (
          <button
            className="send"
            key="stop"
            type="button"
            aria-label="停止生成"
            onClick={stop}
          >
            <Square fill="white" />
          </button>
        ) : (
          <button
            key="send"
            className="send"
            aria-label="发送"
            disabled={!input.trim()}
          >
            <ArrowUp />
          </button>
        )}
      </form>
      {empty ? (
        <div className="suggestions">
          {(mode === "display"
            ? examples.filter((e) => e.mode === "display")
            : examples.slice(0, 3)
          ).map((e) => (
            <button key={e.id} onClick={() => submit(e.question)}>
              {e.title}
            </button>
          ))}
        </div>
      ) : (
        <small>模型可能出错，请核查重要信息。</small>
      )}
    </footer>
  );
}
