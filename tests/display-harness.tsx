import { useState, lazy } from "react";
import { createRoot } from "react-dom/client";
import {
  Display,
  defineAction,
  defineComponent,
} from "@intelligent-ui/react/display";
import { z } from "zod";

let renders = 0;
let resolve!: () => void;
const resource = new Promise<void>((done) => {
  resolve = done;
});
const Async = lazy(async () => {
  await resource;
  return { default: () => <span>延迟组件完成</span> };
});
const base = {
  display: true,
  description: "测试",
  props: z.object({}),
  example: "<text/>",
};
defineComponent({
  ...base,
  name: "stable",
  render: () => <span>渲染计数 {++renders}</span>,
});
defineComponent({ ...base, name: "slow", render: Async });
defineComponent({
  ...base,
  name: "fault",
  render: () => {
    throw Error("deliberate view failure");
  },
});
const order = defineAction(
  "订单",
  z.strictObject({ id: z.number().int().positive() }),
);
const prefix =
  '<card><stable/><fault/><slow/><button action="order" params={{id:0}}>错误参数</button><button action="order" params={{id:7}}>正常参数</button><stat';
function Test() {
  const [source, change] = useState(prefix);
  const [id, setId] = useState(0);
  return (
    <>
      <button
        onClick={() => change(prefix + ' label="已完成" value={34}/></card>')}
      >
        续写
      </button>
      <button onClick={() => resolve()}>加载</button>
      <button onClick={() => change("<text>新回答</text>")}>替换</button>
      <Display
        source={source}
        streaming={!source.endsWith(">")}
        actions={{ order: order.handle((p) => setId(p.id)) }}
      />
      <output>订单 {id}</output>
    </>
  );
}
createRoot(document.body.appendChild(document.createElement("main")), {
  onCaughtError: (error) => {
    if (
      !(error instanceof Error) ||
      error.message !== "deliberate view failure"
    )
      throw error;
  },
}).render(<Test />);
