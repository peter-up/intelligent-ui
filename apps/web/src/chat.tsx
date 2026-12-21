import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ChartNoAxesCombined,
  CodeXml,
  Coffee,
  Package,
  RotateCcw,
  SquarePen,
} from "lucide-react";
import { Renderer, ShadcnProvider, useUIStream } from "@intelligent-ui/react";
import { coffee, opened, presets } from "./examples";
import type { EditorInput } from "./playground";

type Turn = EditorInput & {
  id: number;
  question: string;
  topic: string;
  intro: string;
};
const prompts = [
  {
    label: "Coffee calculator",
    question: "What could I earn selling 80 cups of coffee a day?",
    icon: Coffee,
  },
  {
    label: "Portfolio chart",
    question: "How has my portfolio changed this month?",
    icon: ChartNoAxesCombined,
  },
  { label: "Track an order", question: "Where is my order?", icon: Package },
];
function reply(
  question: string,
  id: number,
  previous?: string,
  cups = 80,
): Turn {
  const count = question.match(/\b(\d{1,3})\b/)?.[1];
  const base = { question, id, interactive: false };
  if (/statement|breakdown|账单/i.test(question))
    return {
      ...base,
      topic: "statement",
      intro: "Here’s the breakdown for May.",
      source: presets.statement.source,
    };
  if (/track|journey|timeline|轨迹/i.test(question) && previous === "orders")
    return {
      ...base,
      topic: "delivery",
      intro: "Your package has reached the local sorting center.",
      source: presets.delivery.source,
    };
  if (/delivery|package|shipment|order|tracking|快递|订单/i.test(question))
    return {
      ...base,
      topic: "orders",
      intro:
        "Your order is on its way to Brooklyn. You can check its progress below.",
      source: presets.orders.source,
    };
  if (/portfolio|balance|chart|投资|资产/i.test(question))
    return {
      ...base,
      topic: "portfolio",
      intro:
        "Here’s your sample portfolio. Select a time range to explore the trend.",
      source: presets.portfolio.source,
    };
  if (previous === "coffee" && /break.even|break even|保本/i.test(question))
    return {
      ...base,
      topic: "coffee",
      intro:
        "Each cup contributes $3 after ingredients. It takes 40 cups to cover the fixed cost.",
      source:
        '<Card><CardHeader title="Break-even point" subtitle="40 cups per day" /><TextContent text="At ' +
        cups +
        " cups, your daily profit is $" +
        (cups * 3 - 120) +
        '." /></Card>',
    };
  if (
    /coffee|cups?|espresso|latte|咖啡/i.test(question) ||
    (previous === "coffee" &&
      (count || /profit|cost|revenue|利润/i.test(question)))
  ) {
    const amount = count === undefined ? cups : Math.min(200, Number(count));
    return {
      ...base,
      topic: "coffee",
      interactive: true,
      intro:
        "Move the slider to compare daily revenue, costs and profit. This example covers up to 200 cups.",
      source: coffee(amount),
    };
  }
  return {
    ...base,
    topic: "help",
    intro:
      "This demo uses local examples. Try one of the prompts below, or ask about coffee sales, a portfolio or an order.",
    source:
      '<TextContent text="For example, try **What if I sell 120 cups?**" />',
  };
}
async function* chunks(source: string, signal: AbortSignal) {
  const step = Math.max(16, Math.ceil(source.length / 24));
  for (let i = 0; i < source.length && !signal.aborted; i += step) {
    yield source.slice(i, i + step);
    await new Promise((resolve) => setTimeout(resolve, 35));
  }
}
interface AnswerProps {
  turn: Turn;
  send: (q: string) => void;
  edit: (input: EditorInput) => void;
  done: () => void;
  remember: (n: number) => void;
}
function Answer({ turn, send, edit, done, remember }: AnswerProps) {
  const [revision, replay] = useState(0);
  const mode = turn.interactive ? "interactive" : "display";
  const ui = useUIStream(turn.id + "/" + revision, {
    request: turn.question,
    mode,
    components: opened,
    connect: async (signal) => {
      const { createUIResponse } =
        await import("../../../packages/react/src/server/stream");
      return createUIResponse(chunks(turn.source, signal), {
        signal,
        mode,
        components: opened,
        intervalMs: 0,
      });
    },
    onFinish: done,
  });
  const n = ui.frame?.state.cups;
  useEffect(() => {
    if (typeof n === "number") remember(n);
  }, [n, remember]);
  return (
    <article className="turn">
      <div className="ask">{turn.question}</div>
      <div className="response">
        <img alt="" src="./mark.svg" />
        <div>
          <div className="replyTitle">
            Intelligent UI{" "}
            <span>{turn.interactive ? "Interactive" : "Display"}</span>
          </div>
          <p>{turn.intro}</p>
          <ShadcnProvider
            locale="en"
            onAction={(e) => {
              if (e.type !== "click" || ui.busy) return;
              if (turn.topic === "portfolio") send("Show my May statement");
              if (turn.topic === "orders") send("Show the shipping timeline");
            }}
          >
            {ui.frame && (
              <Renderer
                tree={ui.frame.tree}
                send={ui.send}
                components={opened}
              />
            )}
          </ShadcnProvider>
          {ui.error && <p role="alert">{ui.error}</p>}
          <div className="turnActions">
            {ui.busy ? (
              <span role="status">Streaming…</span>
            ) : (
              <>
                <button onClick={() => edit(turn)}>
                  <CodeXml />
                  Open in Playground
                </button>
                <button onClick={() => replay((i) => i + 1)}>
                  <RotateCcw />
                  Replay
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
export default function Chat({
  onEdit,
}: {
  onEdit: (input: EditorInput) => void;
}) {
  const [turns, set] = useState<Turn[]>(() => [reply(prompts[0].question, 0)]);
  const [draft, write] = useState("");
  const [waiting, wait] = useState(true);
  const [cups, remember] = useState(80);
  const list = useRef<HTMLDivElement>(null);
  const next = useRef(1);
  const current = turns.at(-1);
  function send(q: string) {
    if (waiting || !q.trim()) return;
    const response = reply(q.trim(), next.current++, current?.topic, cups);
    set((prev) => [...prev.slice(-11), response]);
    write("");
    wait(true);
  }
  useEffect(() => {
    const el = list.current!;
    const bottom = () => {
      el.scrollTop = el.scrollHeight;
    };
    bottom();
    const observer = new ResizeObserver(bottom);
    if (el.lastElementChild) observer.observe(el.lastElementChild);
    return () => observer.disconnect();
  }, [current?.id]);
  return (
    <div className="chatPage">
      <div className="chatHead">
        <h1>Chat demo</h1>
        <button
          className="plain"
          onClick={() => {
            set([]);
            remember(80);
            wait(false);
            write("");
          }}
        >
          <SquarePen />
          New chat
        </button>
      </div>
      <div
        className="conversation"
        ref={list}
        role="log"
        aria-label="Example conversation"
      >
        {!turns.length && (
          <div className="welcome">
            <img src="./mark.svg" alt="" />
            <h2>Try a sample conversation</h2>
            <p>Choose a prompt below to see the UI stream in.</p>
          </div>
        )}
        {turns.map((t) => (
          <Answer
            key={t.id}
            turn={t}
            send={send}
            edit={onEdit}
            done={() => {
              if (t.id === current?.id) wait(false);
            }}
            remember={t.id === current?.id ? remember : ignore}
          />
        ))}
      </div>
      <div className="compose">
        <div className="suggestions">
          {prompts.map((m) => (
            <button
              key={m.label}
              disabled={waiting}
              onClick={() => send(m.question)}
            >
              <m.icon />
              {m.label}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(draft);
          }}
        >
          <input
            aria-label="Message"
            value={draft}
            onChange={(e) => write(e.target.value)}
            maxLength={360}
            placeholder={
              current?.topic === "coffee"
                ? "What if I sell 120 cups?"
                : "Ask about coffee, orders or a portfolio…"
            }
          />
          <button aria-label="Send message" disabled={waiting || !draft.trim()}>
            <ArrowUp />
          </button>
        </form>
        <small>
          Sample responses run locally. No model or API key is used.
        </small>
      </div>
    </div>
  );
}
function ignore() {}
