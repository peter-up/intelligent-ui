import { renderToStaticMarkup } from "react-dom/server";
import { Renderer } from "@intelligent-ui/react";
import { UIProvider, type HostViewProps } from "@intelligent-ui/react";
import type { VNode } from "@intelligent-ui/react/protocol";
import { names } from "./catalog";
import type { Node } from "./score";

const text = (value: unknown) =>
  value == null
    ? ""
    : typeof value === "object"
      ? JSON.stringify(value)
      : String(value);
function view(type: string) {
  return function Slot({ props: p, children }: HostViewProps) {
    const label = text(
      p.label ?? p.name ?? p.title ?? p.text ?? p.triggerLabel,
    );
    const scalar = [
      "title",
      "subtitle",
      "text",
      "textMarkdown",
      "label",
      "name",
      "trigger",
      "category",
      "description",
      "details",
      "placeholder",
      "fallback",
      "codeString",
      "hint",
      "value",
      "actionLabel",
      "alt",
      "tags",
      "images",
      "labels",
      "values",
      "points",
      "data",
      "confirmLabel",
      "cancelLabel",
      "currentPage",
      "totalPages",
      "x",
      "y",
      "z",
    ]
      .map((k) => text(p[k]))
      .filter(Boolean)
      .join(" ");
    switch (type) {
      case "Button":
      case "FollowUpItem":
        return <button type="button">{label}</button>;
      case "Input":
      case "TextArea":
      case "Slider":
      case "DatePicker":
        return (
          <label>
            {label}
            <input
              readOnly
              value={text(p.value)}
              placeholder={text(p.placeholder)}
            />
          </label>
        );
      case "Progress":
        return (
          <label>
            {label}
            <progress max={100} value={Number(p.value)} />
          </label>
        );
      case "Separator":
        return <hr />;
      case "Heading":
        return <h3>{scalar}</h3>;
      case "Table":
        return <div role="table">{children}</div>;
      case "Col":
        return <div role="columnheader">{scalar}</div>;
      default:
        return (
          <section data-kind={type}>
            {scalar}
            {children}
          </section>
        );
    }
  };
}
// A common inert projection for non-blank checks. No fetching image URLs,
// executing actions, parsing embedded HTML or grading theme aesthetics.
const views = Object.fromEntries(names.map((name) => [name, view(name)]));
const vnode = (n: Node): VNode => ({
  type: n.type,
  events: {},
  props: n.props,
  children: n.children.map(vnode),
});
export function renderScreen(root: Node) {
  const html = renderToStaticMarkup(
    <UIProvider views={views}>
      <Renderer tree={[vnode(root)]} send={() => {}} />
    </UIProvider>,
  );
  return html.includes('role="alert"')
    ? ""
    : html
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}
