import { useCallback, useEffect, useRef, useState } from "react";
import { Menu, ChevronDown, Download, Share, Ellipsis } from "lucide-react";
import { Answer } from "./Answer";
import { Composer } from "./Composer";
import { Dialogs } from "./Dialogs";
import { Sidebar } from "./Sidebar";
import { load, save, preferredProfile, promptPreference } from "./storage";
import {
  builtins,
  shareThread,
  type Modal,
  type Thread,
  type Turn,
  type Inspect,
} from "./threads";
import type { RenderMode } from "@intelligent-ui/react/protocol";
import { displayExample } from "../examples/display";
import summary from "../examples/summary.dil?raw";
import starter from "../examples/bagels.dil?raw";
export default function App() {
  const [mine, update] = useState(() => load<Thread[]>("threads", []));
  const threads = [...mine, ...builtins];
  const current = () =>
    threads.find((t) => t.id === location.hash.slice(1)) ?? builtins[0];
  const [thread, select] = useState(current);
  const [mode, setMode] = useState<RenderMode>(
    thread.turns.at(-1)?.mode ?? "interactive",
  );
  const [panel, toggle] = useState(innerWidth > 800),
    [modal, open] = useState<Modal>(""),
    [studio, inspect] = useState<Inspect>();
  const [input, edit] = useState(""),
    [model, configure] = useState(""),
    [notice, show] = useState(""),
    [working, busy] = useState(false);
  const stopRef = useRef(() => {}),
    main = useRef<HTMLElement>(null),
    field = useRef<HTMLTextAreaElement>(null);
  const suggest = useCallback((value: string) => {
    edit(value);
    field.current?.focus();
  }, []);
  const close = () => {
    open("");
    inspect(undefined);
  };
  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((c) => configure(c.model ?? ""))
      .catch(() => configure(""));
  }, []);
  useEffect(() => {
    const narrow = matchMedia("(max-width: 800px)");
    function onResize() {
      if (narrow.matches) toggle(false);
    }
    narrow.addEventListener("change", onResize);
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        close();
        if (innerWidth <= 800) toggle(false);
      }
    }
    function back() {
      const next = current();
      select(next);
      setMode(next.turns.at(-1)?.mode ?? "interactive");
      close();
      busy(false);
    }
    window.addEventListener("keydown", key);
    window.addEventListener("popstate", back);
    return () => {
      narrow.removeEventListener("change", onResize);
      window.removeEventListener("keydown", key);
      window.removeEventListener("popstate", back);
    };
  }, [mine]);
  useEffect(() => {
    let timeout = 0;
    function flash(e: Event) {
      show((e as CustomEvent).detail);
      clearTimeout(timeout);
      timeout = window.setTimeout(() => show(""), 2100);
    }
    window.addEventListener("notice", flash);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("notice", flash);
    };
  }, []);
  function go(t: Thread) {
    select(t);
    if (t.turns.length) setMode(t.turns.at(-1)?.mode ?? "interactive");
    close();
    edit("");
    busy(false);
    if (innerWidth <= 800) toggle(false);
    history.pushState({}, "", "#" + t.id);
    if (main.current) main.current.scrollTop = 0;
    if (!t.turns.length) field.current?.focus();
  }
  function storeThread(t: Thread) {
    const next = [t, ...mine.filter((x) => x.id !== t.id)].slice(0, 35);
    update(next);
    save("threads", next);
  }
  function submit(q: string, s?: string, selectedMode: RenderMode = mode) {
    if (!q.trim() || working) return;
    const id = crypto.randomUUID();
    const turns = s ? [] : thread.turns;
    const profile = preferredProfile(selectedMode);
    const t = {
      id: s || builtins.includes(thread) ? crypto.randomUUID() : thread.id,
      title: turns.length ? thread.title : q.slice(0, 26),
      turns: [
        ...turns,
        {
          id,
          question: q,
          source: s,
          stream: true,
          mode: selectedMode,
          profile: s && profile === "standard" ? undefined : profile,
          verbosity: promptPreference(),
        },
      ],
    };
    go(t);
    busy(true);
    requestAnimationFrame(() =>
      main.current
        ?.querySelector("article:last-child")
        ?.scrollIntoView({ block: "start" }),
    );
  }
  function complete(turn: Turn, source: string) {
    const t = {
      ...thread,
      turns: thread.turns.map((x) =>
        x.id === turn.id ? { ...turn, source, stream: false } : x,
      ),
    };
    select(t);
    storeThread(t);
    busy(false);
  }
  function sourceEditor() {
    inspect({
      turn: {
        mode,
        id: "custom",
        question: "运行自定义界面",
        modelRequest: null,
      },
      source: (mode === "display"
        ? (displayExample(preferredProfile(mode)) ?? summary)
        : starter
      ).trimEnd(),
    });
    open("");
  }
  const empty = !thread.turns.length;
  const sidebarItem = (t: Thread) => (
    <button
      title={t.title}
      className={t.id === thread.id ? "selected" : ""}
      key={t.id}
      onClick={() => go(t)}
    >
      <span>{t.title}</span>
    </button>
  );

  const navigation = { threads, go, open, model, sidebarItem, sourceEditor };
  return (
    <div className="shell">
      {panel && <Sidebar {...navigation} toggle={toggle} />}
      <section className="body">
        <header>
          <div>
            {!panel && (
              <button aria-label="展开边栏" onClick={() => toggle(true)}>
                <Menu />
              </button>
            )}
            <button className="brand" onClick={() => open("model")}>
              Intelligent UI <ChevronDown />
            </button>
          </div>
          {!empty && (
            <div>
              {!working && (
                <button className="share" onClick={() => shareThread(thread)}>
                  {builtins.includes(thread) ? (
                    <>
                      <Share />
                      分享
                    </>
                  ) : (
                    <>
                      <Download />
                      导出
                    </>
                  )}
                </button>
              )}
              <button aria-label="更多" onClick={() => open("more")}>
                <Ellipsis />
              </button>
            </div>
          )}
        </header>
        <main ref={main}>
          <div className="conversation">
            {thread.turns.map((turn, i) => (
              <Answer
                key={turn.id}
                turn={turn}
                history={thread.turns.slice(0, i)}
                complete={complete}
                stopRef={stopRef}
                inspect={inspect}
                suggest={suggest}
              />
            ))}
          </div>
        </main>

        <Composer
          mode={mode}
          setMode={setMode}
          field={field}
          empty={empty}
          working={working}
          input={input}
          edit={edit}
          submit={submit}
          add={() => open("add")}
          stop={() => stopRef.current()}
        />
      </section>
      {(modal || studio) && (
        <Dialogs
          {...navigation}
          onDisplay={() => setMode("display")}
          modal={modal}
          studio={studio}
          close={close}
          submit={submit}
        />
      )}
      {notice && <div className="toast">{notice}</div>}
    </div>
  );
}
