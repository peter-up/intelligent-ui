import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import {
  UIProvider,
  Display,
  type HostViews,
} from "@intelligent-ui/react/display";
import { promptFor } from "@intelligent-ui/react/server";
const source =
  '<card title="报告"><stat value={250} unit="¥"/><button action="go">打开</button></card>';
test("视图按应用隔离，不改提示词或按钮的动作校验", () => {
  const prompt = promptFor({ mode: "display" });
  const outer: HostViews = {
    card: ({ children }) => <article>{children}</article>,
    stat: () => <i>外层</i>,
  };
  const view = renderToStaticMarkup(
    <UIProvider views={outer} Button={(p) => <button {...p} data-host="yes" />}>
      <UIProvider
        views={{
          stat: ({ DefaultView, ...p }) => (
            <aside>
              <DefaultView {...p} />
            </aside>
          ),
        }}
      >
        <Display source={source} />
      </UIProvider>
      <Display source={source} actions={{ go: () => {} }} />
    </UIProvider>,
  );
  assert.equal(view.match(/<article>/g)?.length, 2);
  assert.match(view, /<aside>.*¥250.*<\/aside>/);
  assert.equal(view.match(/<i>外层<\/i>/g)?.length, 1);
  assert.equal(view.match(/disabled=""/g)?.length, 1);
  assert.equal(view.match(/data-host="yes"/g)?.length, 2);
  const plain = renderToStaticMarkup(<Display source={source} />);
  assert.doesNotMatch(plain, /data-host|<article>/);
  assert.equal(promptFor({ mode: "display" }), prompt);
});
test("视图覆盖无法给未注册或被禁止的组件放行", () => {
  const html = renderToStaticMarkup(
    <UIProvider
      views={{ html: () => <span>执行</span>, stat: () => <span>执行</span> }}
    >
      <Display source="<stat/><html/>" components={[]} />
    </UIProvider>,
  );
  assert.doesNotMatch(html, /执行/);
});
