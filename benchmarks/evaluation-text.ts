import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { parseHTML } from "linkedom";
import { Renderer } from "@intelligent-ui/react";
import type { Child } from "@intelligent-ui/react/protocol";

// Score the text React actually renders, including units and labels. A raw
// control value or a hidden property is not evidence of a displayed result.
export function visible(tree: Child[]): string {
  const html = renderToStaticMarkup(
    createElement(Renderer, { tree, send() {} }),
  );
  const { document } = parseHTML("<html><body>" + html + "</body></html>");
  // Chart axis ticks can match a target number unrelated to the answer.
  document.querySelectorAll("svg").forEach((svg) => svg.remove());
  return document.body.textContent ?? "";
}
