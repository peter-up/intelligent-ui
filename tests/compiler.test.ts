import { test } from "node:test";
import assert from "node:assert/strict";
import { compile, Compiler } from "../packages/react/src/compiler";
import { examples as all } from "../apps/demo/src/server/examples";
const examples = all.filter((e) => e.mode !== "display");
import { engine, flatten, find } from "./helpers";
for (const x of examples)
  test("完整示例 " + x.id, () => {
    const e = engine();
    const p = compile(x.source);
    assert.deepEqual(p.recoveryDiagnostics, []);
    const frame = e.run({ type: "install", program: p });
    assert.ok(flatten(frame.tree).some((n) => Object.keys(n.events).length));
  });
test("每个示例的分片编译结果与一次性编译相同，已提交 AST 身份稳定", () => {
  for (const e of examples) {
    const s = e.source;
    const c = new Compiler();
    let first;
    for (let i = 0; i < s.length; i += 13) {
      c.push(s.slice(i, i + 13));
      if (first) assert.equal(c.ast.children[0], first);
      if (c.ast.children[0]?.end !== undefined) first = c.ast.children[0];
    }
    const p = c.push("", true);
    assert.deepEqual(p, compile(s), e.id);
    assert.equal(c.stats.committed, s.length);
    if (e.id === "billing") assert.ok(c.stats.cacheHits > 50);
  }
});
test("错位标签、未闭合声明、错误表达式按片段恢复", () => {
  const p = compile(
    "<card><box>前文</card>\n{@body const x=\n<text>{1+}</text><text>后文</text>",
  );
  assert.ok(p.recoveryDiagnostics.length >= 3);
  const e = engine();
  assert.match(
    JSON.stringify(e.run({ type: "install", program: p }).tree),
    /后文/,
  );
});
test("Markdown 围栏内不执行，嵌套表达式、模板、JSX map", () => {
  const frame = engine().run({
    type: "install",
    program: compile(
      "```js\n{@body throw 0}\n```\n<box>{[1,2].map(x=><text key={x}>{`n=${x}`}</text>)}</box>",
    ),
  });
  assert.deepEqual(find(frame, "text", 1).children, ["n=2"]);
});
test("模板中间的动态值保留在同一个 Markdown 段落", () => {
  const frame = engine().run({
    type: "install",
    program: compile("{@body const n=5}今天有 **{n}** 个任务"),
  });
  assert.equal(frame.tree.length, 1);
  assert.equal(
    find(frame, "markdown").children.join(""),
    "今天有 **5** 个任务",
  );
});

test("文档中的 DIL 示例通过编译和运行", async () => {
  const { readFileSync } = await import("node:fs");
  const code = readFileSync("docs/dil.md", "utf8");
  const snippets = [...code.matchAll(/```mdx\n([\s\S]*?)\n```/g)];
  assert.ok(snippets.length > 0);
  for (const [, s] of snippets) {
    const program = compile(s);
    assert.deepEqual(program.recoveryDiagnostics, []);
    assert.ok(engine().run({ type: "install", program }).tree.length > 0);
  }
});
