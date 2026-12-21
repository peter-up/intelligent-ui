import { test } from "node:test";
import { Engine } from "../packages/react/src/runtime/engine";
import { getQuickJS } from "quickjs-emscripten";
import type { Frame, Child, VNode } from "../packages/react/src/protocol";
const wasm = await getQuickJS();
const sessions: Engine[] = [];
export function engine() {
  const e = new Engine(wasm);
  sessions.push(e);
  return e;
}
test.afterEach(() => {
  for (const e of sessions.splice(0)) e.close();
});
export function flatten(tree: Child[]): VNode[] {
  return tree.flatMap((n) =>
    typeof n === "object" ? [n, ...flatten(n.children)] : [],
  );
}
export function find(f: Frame, type: string, index = 0) {
  return flatten(f.tree).filter((n) => n.type === type)[index];
}
export function button(f: Frame, n = 0) {
  return flatten(f.tree).filter((x) => x.type === "button")[n].events.onClick;
}
