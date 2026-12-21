import { useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { audit, authorize, useBlocked } from "./permissions";

const shell = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'none';style-src 'unsafe-inline';form-action 'none';base-uri 'none'"><style>body{font:15px/1.5 system-ui;color:#171717;margin:12px}button,input,select{font:inherit;padding:6px 12px;border-radius:12px;border:1px solid #ddd}button{cursor:pointer}</style><body></body>`;
const sanitize = (text: string) =>
  DOMPurify.sanitize(text, {
    ALLOWED_TAGS:
      "div span p b i em strong h1 h2 h3 h4 ul li ol br hr pre code section article main small button label input textarea select option output progress meter table tbody tr th td style".split(
        " ",
      ),
    ALLOWED_ATTR:
      "id class style type value selected checked disabled min max step name placeholder for data-iui aria-label".split(
        " ",
      ),
    ALLOW_DATA_ATTR: false,
  });
export function InteractiveHTML({ source }: { source: string }) {
  const [started, signal] = useState(false);
  const blocked = useBlocked("html");
  const [active, run] = useState(false),
    [ready, loaded] = useState(false),
    [error, fail] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (blocked) run(false);
  }, [blocked]);
  useEffect(() => {
    const iframe = frame.current,
      doc = iframe?.contentDocument;
    if (!ready || !iframe || !doc) return;
    const paint = (markup: string) => {
      const focused = doc.activeElement?.getAttribute("data-iui");
      doc.body.innerHTML = sanitize(markup);
      for (const input of doc.querySelectorAll("input")) {
        if (
          ![
            "text",
            "number",
            "checkbox",
            "radio",
            "range",
            "date",
            "time",
            "button",
            "color",
          ].includes(input.type)
        )
          input.replaceWith(doc.createTextNode("[Unsupported input type]"));
        else input.autocomplete = "off";
      }
      if (focused)
        Array.from(doc.querySelectorAll<HTMLElement>("[data-iui]"))
          .find((x) => x.dataset.iui === focused)
          ?.focus();
      iframe.style.height =
        Math.max(92, Math.min(550, doc.body.scrollHeight + 32)) + "px";
    };
    paint(source);
    if (!active || blocked) return;
    const worker = new Worker(
      new URL("../runtime/html.worker.ts", import.meta.url),
      { type: "module" },
    );
    let timer = 0,
      first = true;
    function stop(msg: string) {
      fail(msg);
      audit("html", "Failed");
      run(false);
      worker.terminate();
    }
    function send(payload: unknown) {
      clearTimeout(timer);
      timer = window.setTimeout(
        () => stop("The script timed out and was stopped"),
        6000,
      );
      worker.postMessage(payload);
    }
    worker.onerror = () => stop("Could not load the sandbox");
    worker.onmessage = ({ data }) => {
      clearTimeout(timer);
      if (data.error) return stop(data.error);
      paint(data.markup);
      if (first) {
        audit("html", "Completed");
        first = false;
        signal(true);
      }
    };
    function forward(e: Event) {
      const target = e.target as HTMLInputElement;
      if (first || !e.isTrusted || target?.dataset?.iui === undefined) return;
      send({
        type: e.type,
        id: Number(target.dataset.iui),
        value: target.value,
        checked: target.checked,
      });
    }
    send({ source });
    const events = ["click", "input", "change"];
    events.forEach((name) => doc.addEventListener(name, forward));
    return () => {
      clearTimeout(timer);
      worker.terminate();
      events.forEach((name) => doc.removeEventListener(name, forward));
    };
  }, [ready, active, source, blocked]);
  return (
    <div className="html-preview">
      <iframe
        title="Sandboxed HTML preview"
        ref={frame}
        sandbox="allow-same-origin"
        srcDoc={shell}
        onLoad={() => loaded(true)}
      />
      <div className="bar">
        <small>
          {blocked
            ? "HTML scripting is disabled"
            : active
              ? started
                ? "Running in a QuickJS sandbox"
                : "Starting script…"
              : "Static preview · Scripts run in a separate sandbox"}
        </small>
        <button
          className="action"
          disabled={blocked}
          onClick={() => {
            fail("");
            if (active) {
              run(false);
              audit("html", "Stopped");
            } else if (authorize("html", true)) {
              signal(false);
              run(true);
            }
          }}
        >
          {active ? "Stop script" : "Run script"}
        </button>
      </div>
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
