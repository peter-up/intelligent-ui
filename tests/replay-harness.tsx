import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Display } from "@intelligent-ui/react/display";
import type { Report } from "../benchmarks/comparison";

export type ReplayCase = { id: string; source: string; task: Report };
const root = createRoot(
  document.body.appendChild(document.createElement("main")),
);

// Model text is passed to the product renderer as data. Only a local spy can
// receive a button event. Inspect DOM output independently of the Node scorer.
function verify({ id, source, task }: ReplayCase, index: number) {
  const calls: string[] = [];
  flushSync(() =>
    root.render(
      <Display
        key={index}
        source={source}
        strict
        components={["card", "stat", "button"]}
        actions={{ details: (v) => calls.push(v) }}
      />,
    ),
  );
  const get = (tag: string) =>
    Array.from(
      document.querySelectorAll<HTMLElement>(
        '[data-d-component="' + tag + '"]',
      ),
    );
  const cards = get("card");
  const stats = get("stat");
  const buttons = get("button") as HTMLButtonElement[];
  const card = cards[0];
  const visible = (el: HTMLElement) =>
    el.getClientRects().length > 0 && el.innerText.trim().length > 0;
  const rendered =
    cards.length === 1 &&
    visible(card) &&
    !document.querySelector('[role="alert"]');
  const title =
    rendered &&
    card.querySelector(":scope > strong")?.textContent === task.title;
  const values = stats.map((node) => [
    node.querySelector("small")?.textContent,
    node.querySelector("div")?.textContent,
  ]);
  const metrics =
    stats.every((n) => n.parentElement === card && visible(n)) &&
    JSON.stringify(values) === JSON.stringify(task.rows);
  const button = buttons[0];
  if (
    button &&
    button.parentElement === card &&
    visible(button) &&
    !button.disabled
  )
    button.click();
  const action = task.button
    ? buttons.length === 1 &&
      button?.innerText.trim() === task.button &&
      calls.length === 1 &&
      button === card?.lastElementChild
    : buttons.length === 0 && calls.length === 0;
  const pass = !!(title && metrics && action);
  return { id, rendered, pass, metrics, action, clicked: calls.length === 1 };
}
Object.assign(window, { replay: (cases: ReplayCase[]) => cases.map(verify) });
