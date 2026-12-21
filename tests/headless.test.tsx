import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { renderToStaticMarkup } from "react-dom/server";
import { z } from "zod";
import {
  catalog,
  standardNames,
  standardContracts,
  defineContract,
} from "@intelligent-ui/react/protocol";
import { parseDisplay } from "@intelligent-ui/react/runtime";
import {
  UIProvider,
  Display,
  registerView,
} from "@intelligent-ui/react/headless-react";
import { shadcnViews } from "@intelligent-ui/react/shadcn";
import { promptFor } from "@intelligent-ui/react/server";
import { viewFor } from "../packages/react/src/components/define";

test("构建边界 · Protocol 和 Runtime 可独立使用，React 绑定不引入默认设计系统", async () => {
  for (const entry of [
    "protocol",
    "normalizer",
    "runtime",
    "server",
    "headless-react",
  ]) {
    const { metafile } = await build({
      stdin: {
        contents:
          'import * as api from "@intelligent-ui/react/' +
          entry +
          '";console.log(api)',
        resolveDir: process.cwd(),
      },
      platform: "node",
      format: "esm",
      write: false,
      bundle: true,
      metafile: true,
      logLevel: "silent",
    });
    const files = Object.keys(metafile.inputs);
    const blocked = files.filter(
      (f) =>
        /adapters\/shadcn|recharts|radix-ui|lucide-react/.test(f) ||
        (entry !== "headless-react" &&
          /node_modules\/react|src\/(react|renderer|components)\//.test(f)) ||
        (["protocol", "normalizer"].includes(entry) &&
          /src\/(runtime|display|compiler|server)\//.test(f)),
    );
    assert.deepEqual(blocked, [], entry);
  }
});
test("同一个协议能绑定自有视图、局部覆盖，并独立卸载", () => {
  const contract = defineContract({
    name: "HostCount",
    props: z.object({ value: z.number() }),
    example: "<HostCount value={42}/>",
    description: "计数",
    display: true,
  });
  try {
    assert.ok(!("render" in catalog.get(contract.name)!));
    registerView(contract, ({ props }) => <b>{props.value}</b>);
    const result = renderToStaticMarkup(
      <>
        <Display source={contract.example} />
        <UIProvider
          views={{ HostCount: ({ props }) => <em>{String(props.value)}</em> }}
        >
          <Display source={contract.example} />
        </UIProvider>
      </>,
    );
    assert.match(result, /<b>42<\/b>/);
    assert.match(result, /<em>42<\/em>/);
    assert.throws(() => parseDisplay('<HostCount value="42"/>'));
  } finally {
    contract.unregister();
  }
  assert.ok(!catalog.has(contract.name));
});
test("70 个标准契约都有示例、独立视图和精确字段，提示词不绑定 UI 库", () => {
  assert.equal(standardContracts.length, 70);
  assert.deepEqual(Object.keys(shadcnViews).sort(), [...standardNames].sort());
  for (const c of standardContracts) {
    assert.ok(viewFor(catalog.get(c.name)!));
    assert.ok(
      JSON.stringify(
        parseDisplay(c.example, false, { components: standardNames }),
      ).includes('"type":"' + c.name + '"'),
    );
  }
  const prompt = promptFor({ mode: "display", components: standardNames });
  assert.match(prompt, /CardHeader/);
  assert.match(prompt, /Table/);
  assert.doesNotMatch(prompt, /shadcn|Radix|className|tailwind|onClick/);
});
test("非执行式恢复仅处理可信标识、无属性分组和已知的枚举误用", () => {
  const raw =
    '<Card variant="row"><div><TextContent>原文</TextContent><ListBlock variant={number}><ListItem title="研讨会"/></ListBlock></div><Badge text="完成" variant="success"/><BarChart labels={["A"]} variant="linear"><Series category="件" values={[1]}/></BarChart></Card>';
  assert.throws(() => parseDisplay(raw));
  const tree = JSON.stringify(parseDisplay(raw, false, { strict: false }));
  for (const expected of [
    '"direction":"row"',
    '"text":"原文"',
    '"variant":"number"',
    '"tone":"success"',
    '"variant":"grouped"',
  ])
    assert.ok(tree.includes(expected));
  assert.doesNotMatch(tree, /#error/);
  for (const source of [
    '<Card><div onclick="bad()"/></Card>',
    "<ListBlock variant={bad()}/>",
    "<ListBlock variant={foo}/>",
    '<Card><button action="open"><div>不可点击</div></button></Card>',
    "<script/>",
  ])
    assert.match(
      JSON.stringify(parseDisplay(source, false, { strict: false })),
      /#error/,
    );
});
