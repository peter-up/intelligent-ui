import { test } from "node:test";
import assert from "node:assert/strict";
import {
  registerComponent,
  ExtensionView,
} from "../packages/react/src/renderer/registry";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { z } from "zod";
test("宿主注册和移除自定义组件，阻止覆盖内置组件", () => {
  const shape = z.object({ label: z.string() });
  const view = ({ props }: { props: { label: string } }) =>
    createElement("b", null, props.label);
  assert.throws(() => registerComponent("box", shape, view));
  const unregister = registerComponent("x-demo", shape, view);
  const html = (props: Record<string, unknown>) =>
    renderToStaticMarkup(
      createElement(ExtensionView, {
        name: "x-demo",
        props,
        emit() {},
        children: null,
      }),
    );
  assert.equal(html({ label: "Hello" }), "<b>Hello</b>");
  assert.match(html({ label: 32 }), /invalid prop/);
  unregister();
  assert.match(html({ label: "Hello" }), /\[x-demo\]/);
});
