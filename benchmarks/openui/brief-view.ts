import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Node } from "./score";
import { SCENARIOS } from "./catalog";
const [run, ...queries] = process.argv.slice(2);
if (!run || !/^[\dTZ-]+$/.test(run)) throw Error("Provide ID");
const dir = join("output/openui", run);
const read = (name: string) => readFileSync(join(dir, name), "utf8");
const seen = new Set(
  existsSync(join(dir, "verdicts.jsonl"))
    ? read("verdicts.jsonl")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l).key)
    : [],
);
const val = (v: unknown) =>
  typeof v === "object" ? JSON.stringify(v) : String(v ?? "");
const shorten = (s: string, max: number) => {
  const t = s.replace(/\s+/g, " ").replaceAll("*", "").trim();
  return t.length <= max ? t : t.slice(0, max - 1) + "…";
};
function digest(n: Node, limit: number): string {
  const p = n.props,
    t = n.type;
  const line = (...values: unknown[]) =>
    shorten(values.map(val).filter(Boolean).join(" "), limit);
  const kids = n.children.map((c) => digest(c, limit)).filter(Boolean);
  const joinKids = kids.join("|");
  if (t === "ListBlock" && kids.length > 2)
    return "list" + kids.length + "[" + kids[0] + ";" + kids.at(-1) + "]";
  const a = (x: unknown) => (Array.isArray(x) ? x : []);
  const choice = () =>
    kids.length > 2
      ? kids
          .slice(0, 2)
          .map((k) => k.slice(0, 18))
          .join(",") +
        "+" +
        (kids.length - 2)
      : joinKids;
  if (t === "Card" || t === "Buttons" || t === "Form") return joinKids;
  if (t === "Separator") return "";
  if (t === "Table")
    return (
      "T" +
      a(n.children[0]?.props.data).length +
      "[" +
      n.children
        .map(
          (c) =>
            shorten(val(c.props.label), 19) +
            (/^(metric|indicator|KPI|Action)$/i.test(val(c.props.label))
              ? "=" + shorten(val(c.props.data), 90)
              : "") +
            (a(c.props.data).some((x) => val(x).trim()) ? "" : "=EMPTY"),
        )
        .join(",") +
      "]"
    );
  if (t.endsWith("Chart"))
    return (
      t.replace("Chart", "") +
      "[" +
      [
        p.yLabel,
        p.xLabel,
        ...n.children.map((c) => c.props.category ?? c.props.name),
        a(p.labels).length,
        a(p.labels)[0],
        a(p.labels).at(-1),
        a(p.values)[0] ?? a(n.children[0]?.props.values)[0],
      ]
        .filter(Boolean)
        .join(",") +
      "]"
    );
  if (["Select", "RadioGroup", "SwitchGroup", "CheckBoxGroup"].includes(t))
    return "@" + line(p.name, p.placeholder) + "[" + choice() + "]";
  if (
    [
      "Button",
      "FollowUpItem",
      "Input",
      "Slider",
      "TextArea",
      "DatePicker",
      "CalendarBlock",
      "DialogBlock",
      "DrawerBlock",
      "AlertDialogBlock",
    ].includes(t)
  )
    return (
      "@" +
      line(
        p.label,
        p.name,
        p.placeholder,
        p.text,
        p.triggerLabel,
        p.title,
        p.confirmLabel,
        t === "DatePicker" ? "date" : "",
      ) +
      (joinKids ? "[" + joinKids + "]" : "")
    );
  if (["TagBlock", "ImageGallery"].includes(t)) return line(p.tags, p.images);
  return [
    line(
      p.title,
      p.subtitle,
      p.text,
      p.textMarkdown,
      p.trigger,
      p.label,
      p.value,
      p.description,
      p.details,
      p.actionLabel,
      p.hint,
      p.codeString,
      p.alt,
      p.fallback,
    ),
    joinKids,
  ]
    .filter(Boolean)
    .join("|");
}
for (const [i, b] of SCENARIOS.entries()) {
  if (
    !queries.includes(b.name) &&
    !queries.includes(String(i + 1)) &&
    !queries.includes(b.band)
  )
    continue;
  const keys = read("blind/" + b.name + ".txt")
    .trim()
    .split("\n")
    .slice(b.reqs + 2)
    .filter((k) => !seen.has(k));
  if (!keys.length) continue;
  console.log(i + 1, b.name, b.prompt.split("\n").slice(1, -1).join("|"));
  for (const key of keys)
    console.log(
      key,
      digest(
        JSON.parse(read("blind/" + key + ".json")),
        i < 10 ? 74 : i < 20 ? 39 : 28,
      ),
    );
}
