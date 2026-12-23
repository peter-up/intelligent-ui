import { preferredProfile, promptPreference } from "./storage";
import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import type { ModelRequest, RenderMode } from "@intelligent-ui/react/protocol";

export function PromptPanel({
  request,
  mode = "interactive",
}: {
  request?: ModelRequest | null;
  mode?: RenderMode;
}) {
  const [part, select] = useState("0");
  const [template, setTemplate] = useState("");
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState("");
  useEffect(() => {
    if (request) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ mode });
    const profile = preferredProfile(mode);
    if (profile) params.set("profile", profile);
    const verbosity = promptPreference();
    if (verbosity) params.set("verbosity", verbosity);
    fetch("/api/prompt?" + params, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(({ system }) => setTemplate(system))
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [request, mode]);

  const messages = request?.messages ?? [];
  const content = request
    ? part === "json"
      ? JSON.stringify(request, null, 2)
      : (messages[Number(part)]?.content ?? "")
    : template;
  async function copy() {
    try {
      await navigator.clipboard.writeText(content);
      setCopied("已复制");
    } catch {
      setCopied("复制失败");
    }
    window.setTimeout(() => setCopied(""), 1800);
  }
  return (
    <div className="prompt-panel">
      <div className="prompt-head">
        <strong>
          {request ? "本轮请求 · " + request.model : "当前系统模板"}
        </strong>
        {request && (
          <select
            aria-label="Prompt 内容"
            className="field"
            value={part}
            onChange={(e) => {
              select(e.target.value);
              setCopied("");
            }}
          >
            {messages.map(({ role }, i) => (
              <option key={i} value={String(i)}>
                {role === "system"
                  ? "系统提示词 · system"
                  : i === messages.length - 1
                    ? "本轮输入 · user"
                    : "历史消息 " + i + " · " + role}
              </option>
            ))}
            <option value="json">完整请求 JSON</option>
          </select>
        )}
      </div>
      {!request && (
        <small>
          {request === null
            ? "本地运行或样本回放，未调用模型。"
            : "这条历史回答没有保存当时的请求。"}
          以下为当前服务端模板。
        </small>
      )}
      <textarea
        key={part}
        aria-label="Prompt 原文"
        readOnly
        spellCheck={false}
        value={content}
        placeholder={failed ? "模板加载失败，请检查服务端" : "正在加载…"}
      />
      <div className="bar">
        <button type="button" onClick={copy} disabled={!content}>
          {copied === "已复制" ? <Check /> : <Copy />}
          {copied || "复制当前内容"}
        </button>
        <small>
          {request ? messages.length + " 条消息 · " : ""}
          {content.length.toLocaleString()} 字符
        </small>
      </div>
    </div>
  );
}
