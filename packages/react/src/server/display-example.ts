import { publicComponents } from "../protocol/catalog";
import { parseDisplay } from "../display/parse";
import type { DisplayActionDescriptions } from "./prompt";

// Only show an action when the host accepts this literal example. Never invent
// structured action arguments or include an action from a different application.
function exampleButton(actions: DisplayActionDescriptions) {
  const value = "View details";
  const candidate = Object.entries(actions).find(
    ([, action]) =>
      typeof action === "string" || action.schema.safeParse(value).success,
  );
  return candidate
    ? `<button action="${candidate[0]}" value="${value}">View details</button>`
    : "";
}

export function filteredDisplayExample(
  components: readonly string[],
  actions: DisplayActionDescriptions,
) {
  const allow = publicComponents().filter(
    (entry) => entry.display && components.includes(entry.name),
  );
  const has = (name: string) => allow.some((entry) => entry.name === name);
  const button = has("button") ? exampleButton(actions) : "";
  const data = has("stat")
    ? '<stat label="Revenue" value="$268"/>'
    : has("text")
      ? "<text>On track</text>"
      : "";
  const body = data + button;
  if (has("card"))
    return '<card title="Daily update">' + (body || "On track") + "</card>";
  if (body) return body;

  // Reuse a standalone static example when possible. A Playground example may
  // rely on excluded wrappers, state or interactive controls.
  for (const entry of allow) {
    if (entry.name === "button" || entry.prompt || entry.shorthand) continue;
    try {
      const tree = parseDisplay(entry.example, false, {
        components: allow.map((e) => e.name).filter((n) => n !== "button"),
      });
      if (tree.some((n) => typeof n !== "string" && n.type === entry.name))
        return entry.example;
    } catch {
      continue;
    }
  }
  return "";
}
