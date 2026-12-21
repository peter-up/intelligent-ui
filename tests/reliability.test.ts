import { test } from "node:test";
import assert from "node:assert/strict";
import { formats, fixture, question, reports } from "../benchmarks/comparison";
import { grade } from "../benchmarks/prompt-grading";
import { orderedCases as cases } from "../benchmarks/reliability-cases";
import {
  wilson,
  pair,
  type Observation,
} from "../benchmarks/reliability-summary";

test("100 个固定题目分层平衡，包含原题，三方标准答案均通过", () => {
  assert.equal(new Set(cases.map((x) => x.id)).size, 100);
  assert.equal(new Set(cases.map((x) => x.user)).size, 100);
  for (const report of reports)
    assert.ok(cases.some((c) => c.user === question(report)));
  for (const size of [1, 2, 3, 4, 5]) {
    const batch = cases.filter((x) => x.size === size);
    assert.equal(batch.length, 20);
    assert.equal(batch.filter((x) => x.task.button).length, 10);
  }
  for (const { task } of cases)
    for (const format of formats) {
      assert.ok(grade(format, fixture(format, task), task).pass);
    }
});
test("报告按题号配对，不依赖响应顺序，区间覆盖极端样本", () => {
  assert.deepEqual(wilson(100, 100), [96.3, 100]);
  assert.deepEqual(wilson(0, 100), [0, 3.7]);
  assert.deepEqual(wilson(50, 100), [40.4, 59.6]);
  const entries = (b: boolean[]) =>
    b.map((pass, i) => ({ id: String(i), pass }) as Observation);
  const a = entries([true, false, true, true]),
    b = entries([true, true, false, true]).reverse();
  assert.deepEqual(pair(a, b), {
    both: 2,
    onlyFirst: 1,
    onlySecond: 1,
    neither: 0,
  });
  assert.throws(() => pair(a, b.slice(1)));
});
test("历史评分器仍能复现原始货币位置和缺少按钮标题的失败", () => {
  const task = reports[1];
  const template = fixture("display", task);
  assert.equal(
    grade(
      "display",
      template.replace('value="¥310"', 'value={310} unit="¥"'),
      task,
      "legacy",
    ).reason,
    "metrics",
  );
  assert.equal(
    grade(
      "display",
      template.replace('label="查看详情"', 'value="查看详情"'),
      task,
      "legacy",
    ).reason,
    "button",
  );
});
test("允许 JSON 节点使用中文 ID，继续拦截保留名称和嵌套路径", () => {
  const task = reports[0],
    source = fixture("json-render", task);
  assert.equal(
    grade("json-render", source.replaceAll("s0", "已完成"), task).pass,
    true,
  );
  for (const id of ["constructor", "__proto__", "prototype", "a/b"])
    assert.equal(
      grade("json-render", source.replaceAll("s0", id), task).pass,
      false,
    );
});
