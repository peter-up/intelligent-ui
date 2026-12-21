import { test } from "node:test";
import assert from "node:assert/strict";
import { compile } from "../packages/react/src/compiler";
import { applyUpdate, diff, type VNode } from "../packages/react/src/protocol";
import { engine, find, button, flatten as nodes } from "./helpers";
test("流内提前点击，后续程序保留语义状态", () => {
  const e = engine();
  const s =
    "{@body const [n,setN]=DIL.useState(0)}<box><button onClick={()=>setN(n+1)}>增加</button>";
  let f = e.run({ type: "install", program: compile(s + "<tex", true) });
  f = e.run({ type: "event", target: find(f, "button").events.onClick });
  f = e.run({
    type: "install",
    program: compile(s + "<text>{n}</text></box>"),
  });
  assert.deepEqual(find(f, "text").children, ["1"]);
  assert.throws(() => e.run({ type: "event", target: "deleted" }));
  assert.equal(f.state.n, 1);
});
test("隔离、执行中断、恢复旧程序", () => {
  const e = engine();
  const frame = e.run({
    type: "install",
    program: compile(
      '<text>{[typeof window,typeof document,typeof fetch,typeof process,typeof postMessage].join(",")}</text><checkbox bind="ok"/>',
    ),
  });
  assert.equal(
    find(frame, "text").children[0],
    Array(5).fill("undefined").join(","),
  );
  assert.throws(
    () => e.run({ type: "install", program: compile("{@body while(true){}}") }),
    /interrupted/,
  );
  assert.equal(
    e.run({
      type: "event",
      target: find(frame, "checkbox").events.onChange,
      value: true,
    }).state.ok,
    true,
  );
});
test("常驻 VM 保留 ref 和 memo，依赖变化按顺序清理 effect，卸载运行清理", () => {
  const source = `{@body const [n,setN]=DIL.useState(0)}
{@body const record=useRef({count:0})}
{@body const value=useMemo(()=>++record.current.count,[Math.floor(n/2)])}
{@body const [history,log]=DIL.useState("")}
{@body useEffect(()=>{log(h=>h+"+"+n);return ()=>log(h=>h+"-"+n)},[n])}
<button onClick={()=>setN(n+1)}>下一步</button><text>{value}</text>`;
  const e = engine();
  let f = e.run({ type: "install", program: compile(source) });
  assert.equal(f.state.history, "+0");
  f = e.run({ type: "event", target: button(f) });
  f = e.run({ type: "install", program: compile(source + "\n收到新内容") });
  assert.deepEqual(nodes(f.tree).find((n) => n.type === "text")?.children, [
    "1",
  ]);
  assert.equal(f.state.history, "+0-0+1");
  f = e.run({ type: "event", target: button(f) });
  assert.deepEqual(nodes(f.tree).find((n) => n.type === "text")?.children, [
    "2",
  ]);
  assert.equal(e.stats.contexts, 1);
  assert.throws(
    () => e.run({ type: "event", target: button(f), revision: 1 }),
    /revision/,
  );
  e.close();
  assert.throws(
    () => e.run({ type: "install", program: compile(source) }),
    /disposed/,
  );
});
test("具名函数组件的 reducer、回调、按 key 重排和卸载", () => {
  const e = engine();
  const prefix =
    '{@body function Counter(){const [v,add]=useReducer((a,b)=>a+b,0);const click=useCallback(()=>add(1),[]); useLayoutEffect(()=>()=>set("cleanup",true),[]); return <button onClick={click}>{v}</button>}}';
  const program = (order: string) =>
    compile(
      prefix +
        order
          .split("")
          .map((key) => '<Counter key="' + key + '"/>')
          .join(""),
    );
  let f = e.run({ type: "install", program: program("ab") });
  f = e.run({ type: "event", target: button(f) });
  const next = e.run({ type: "install", program: program("ba") });
  assert.deepEqual((next.tree[1] as VNode).children, ["1"]);
  const delta = diff(f, next);
  assert.equal(delta.edits[0].kind, "order");
  const moved = applyUpdate(f, delta);
  assert.deepEqual(moved, next);
  assert.equal(moved.tree[1], f.tree[0]);
  assert.throws(() => applyUpdate(next, delta), /revision/);
  f = e.run({ type: "install", program: program("b") });
  assert.equal(f.state.cleanup, true);
});
test("深层更新只发送局部修改，旧帧不被改写", () => {
  const e = engine();
  const a = e.run({
    type: "install",
    program: compile(
      "{@body const [n,setN]=DIL.useState(0)}<box><button onClick={()=>setN(1)}>更新</button><text>{n}</text></box><text>固定内容</text>",
    ),
  });
  const b = e.run({ type: "event", target: button(a) });
  const delta = diff(a, b);
  assert.equal(delta.edits.length, 1);
  assert.ok(!JSON.stringify(delta).includes("固定内容"));
  const result = applyUpdate(a, delta);
  assert.deepEqual(result, b);
  assert.equal(result.tree[1], a.tree[1]);
  assert.deepEqual(nodes(a.tree).find((n) => n.type === "text")?.children, [
    "0",
  ]);
});
test("内置组件 Schema 校验，异常后恢复上一状态", () => {
  const e = engine();
  const f = e.run({
    type: "install",
    program: compile('<button onClick={()=>set("ok",1)}>go</button>'),
  });
  assert.throws(
    () => e.run({ type: "install", program: compile("<slider step={-1}/>") }),
    /step/,
  );
  assert.equal(e.run({ type: "event", target: button(f) }).state.ok, 1);
  assert.equal(e.stats.contexts, 2);
});
