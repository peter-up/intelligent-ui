import { preferredProfile, promptPreference, save } from "./storage";
import {
  displayPresets,
  type RenderMode,
} from "@intelligent-ui/react/protocol";
import { Check, FileCode2, FlaskConical, SquarePen, X } from "lucide-react";
import { useState } from "react";
import { Permissions } from "../../../../packages/react/src/renderer/permissions";
import { Studio } from "./Studio";
import {
  blank,
  builtins,
  type Navigation,
  type Modal,
  type Inspect,
} from "./threads";
export function Dialogs({
  modal,
  onDisplay,
  studio,
  submit,
  close,
  go,
  open,
  model,
  threads,
  sidebarItem,
  sourceEditor,
}: Navigation & {
  modal: Modal;
  onDisplay: () => void;
  studio?: Inspect;
  submit: (q: string, s?: string, mode?: RenderMode) => void;
  close: () => void;
}) {
  const [query, search] = useState("");
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.currentTarget === e.target) close();
      }}
    >
      {studio ? (
        <Studio data={studio} close={close} submit={submit} />
      ) : (
        <section className="modal">
          <div className="bar">
            <strong>
              {
                {
                  search: "搜索聊天",
                  gallery: "示例库",
                  model: "Intelligent UI",
                  more: "聊天选项",
                  add: "添加内容",
                }[modal || "model"]
              }
            </strong>
            <button aria-label="关闭" onClick={close}>
              <X />
            </button>
          </div>
          {modal === "model" ? (
            <>
              <p>
                <Check /> {model || "本地演示"}
              </p>
              <p>
                {model
                  ? "通过兼容接口生成交互回答。"
                  : "可以回放示例、调整参数，或用源码编辑器编写回答。自由问答需要在服务端配置 OPENAI_API_KEY。"}
              </p>
              <label className="bar">
                组件目录
                <select
                  className="render-mode"
                  aria-label="组件目录"
                  defaultValue={preferredProfile() ?? ""}
                  onChange={(e) => {
                    const value = e.target.value;
                    save("catalog-profile", value);
                    if (value === "basic" || value === "enhanced") onDisplay();
                  }}
                >
                  <option value="">兼容现有应用</option>
                  <option value="basic">
                    基础展示 · {displayPresets.basic.components.length}
                  </option>
                  <option value="enhanced">
                    增强展示 · {displayPresets.enhanced.components.length}
                  </option>
                  <option value="standard">
                    标准组件 · {displayPresets.standard.components.length}
                  </option>
                </select>
              </label>
              <label className="bar">
                Prompt 详略
                <select
                  aria-label="Prompt 详略"
                  className="render-mode"
                  defaultValue={promptPreference() ?? ""}
                  onChange={(e) => save("prompt-verbosity", e.target.value)}
                >
                  <option value="">跟随服务端</option>
                  <option value="minimal">最简 · minimal</option>
                  <option value="compact">精简 · compact</option>
                  <option value="detailed">详细 · detailed</option>
                </select>
              </label>
              <small>应用于后续请求，已保存的 Prompt 保持原样。</small>
              <Permissions />
              <small>独立实现 · TypeScript / React / QuickJS</small>
            </>
          ) : modal === "search" || modal === "gallery" ? (
            <>
              {modal === "search" && (
                <input
                  className="field"
                  autoFocus
                  placeholder="搜索聊天"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              )}
              <nav>
                {(modal === "gallery" ? builtins : threads)
                  .filter(
                    (t) =>
                      t.title.includes(query) ||
                      t.turns.some((x) => x.question.includes(query)),
                  )
                  .map(sidebarItem)}
              </nav>
            </>
          ) : (
            <nav>
              <button onClick={sourceEditor}>
                <FileCode2 />
                编写 DIL 源码
              </button>
              <button onClick={() => open("gallery")}>
                <FlaskConical />
                浏览交互示例
              </button>
              {modal === "more" && (
                <button
                  onClick={() => {
                    go(blank());
                  }}
                >
                  <SquarePen />
                  新聊天
                </button>
              )}
            </nav>
          )}
        </section>
      )}
    </div>
  );
}
