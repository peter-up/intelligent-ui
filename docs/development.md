# 开发与验证

## 常用命令

从仓库根目录运行。Playground 和聊天演示使用 `npm run dev:web`，打包与完整验收见[发布检查](release.md)。归档已随源码提供，运行 `node replay.mjs` 无需模型密钥。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动 Express 和 Vite 开发服务 |
| `npm run prompt` | 打印交互系统消息。追加 `-- --display` 查看纯展示版本 |
| `npm run generate` 或 `npm run docs` | 生成系统消息、组件参考和 Playground 清单 |
| `npm run docs:check` | 检查九个生成文件和本地文档链接 |
| `npm run format` | 使用 Prettier 格式化代码，不改写 DIL 和抓包样本 |
| `npm run typecheck` · `npm test` | 类型检查与 Node 测试 |
| `npm run check` | 依次执行格式检查、文档检查、自动化测试和生产构建 |
| `npm run eval` · `npm run eval:live` | [离线与真实模型评测](../prompts/README.md) |
| `npm run benchmark` | 独立验证五套提示，重放发布候选版的 1,320 份新回答并检查评测界面，无需密钥。详见[评测指南](../benchmarks/README.md)。 |
| `npm run benchmark:build` · `npm run benchmark:preview` | 构建并预览独立评测页面，端口 4174 |
| `npm run benchmark:sdk` · `npm run benchmark:sdk:replay` | 验证并重放 SDK 的 368 份原始回答，使用 `npm run benchmark:sdk:fixed` 验证修复后成绩。`benchmark:sdk:live` 会发出最多 368 次计费请求。 |
| `npm run benchmark:prompts` · `npm run benchmark:prompts:replay` | 检查五种英文提示及其 920 份独立回答。只有 `benchmark:prompts:live` 才会重新发起这 920 次计费请求。 |
| `npm run benchmark:live` | 重新生成 66 题 × 5 框架 × 4 轮，最多 1,320 次计费请求 |
| `npm run bench` | 运行交互编译和执行基准，以及三种展示格式的离线对比 |
| `npm run bench:compare` | 仅运行[展示格式对比与完整前缀对照](benchmarks.md) |
| `npm run bench:openui` | 只验证 [46 道题与 70 个组件](openui.md)并导出模板。带 `:live` 的命令会发出 552 个计费请求。 |
| `npm run bench:reliability:replay -- <运行目录名>` | 离线重评 600 份输出，在 Chromium 检查 200 张 Display 卡片并导出回归样本。需要原始运行记录。 |
| `npm run bench:reliability` | 离线验证[100 道同题对照](reliability.md)。带 `:live` 的命令会发出 600 个计费请求。 |
| `npm run bench:prompts` | 离线生成并验证原生与等预算 Prompt |
| `npm run bench:prompts:live` | [GPT-6 Luna 两组对比](prompt-benchmarks.md)，18 个计费请求 |
| `npm run bench:live` | 真实模型生成对比，最多 9 个计费请求，独立于 verify |
| `npm run browser` | 测试正在运行的应用，默认访问 5173 端口 |
| `npm run source:check` · `npm run pack:source` | [发布前检查和源码打包](release.md) |
| `npm run verify` | 检查 SDK、应用及浏览器演示，评测单独运行 |
| `npm run landscape` | 重新生成星轨场景的本地纹理 |

生产版使用 `npm run build` 和 `npm start`。仅提供 dist 目录无法处理流式请求。服务端还需要源码、Prompt、DIL 示例和 fixtures。修改服务器、配置或 Prompt 后请重启进程。

## 切换展示组件

本地聊天中，点击顶部 Intelligent UI，在「组件目录」里选择「基础展示 · 8」或「增强展示 · 16」。选择后自动切到纯展示，切回交互模式不会限制交互组件。已保存的请求保留原 Prompt。离线可试「本周订单简报」。用 `npm run --silent prompt -- --basic` 或 `--enhanced` 检查系统消息。

在静态 Playground 的 Display 编辑器左上角切换目录。每档独立保留当前草稿，切换目录会停止回放。可直接打开本地 [Basic](http://127.0.0.1:4173/#/playground/basic) 或 [Enhanced](http://127.0.0.1:4173/#/playground/enhanced)。

## 添加一个对话示例

1. 在 [示例目录](../apps/demo/src/examples) 新增 `<id>.dil`，在 [index.ts](../apps/demo/src/examples/index.ts) 中登记唯一 id、标题、问题和关键词。离线模式按登记顺序匹配关键词。
2. 检查 `/#<id>` 能否直接打开，试用源码编辑、重置和流式重播。交互示例需要至少一个有效的交互事件。纯展示示例请像 `summary` 一样标记 `mode: "display"`，仅使用静态属性和已注册的宿主动作。
3. 运行 `npm test`。编译器测试会对每个交互示例比较分片输入和一次性编译的最终程序。计费示例单独读取公开样本，无需复制文件。

## 添加组件

只换外观时按 [Headless 指南](headless.md) 使用 `UIProvider`。增加模型可用的新标签时，先在 [custom.ts](../packages/react/src/protocol/catalog/custom.ts) 追加契约。

```ts
export const scoreChip = defineComponent({
  name: "x-score",
  description: "显示得分并增加一分",
  props: z.object({ value: z.number().int() }),
  events: { onAdd: z.void() },
  example: `{@body const [n,setN]=DIL.useState(0)}
<x-score value={n} onAdd={()=>setN(n+1)}/>`,
})
```

在 [custom.tsx](../packages/react/src/components/custom.tsx) 中绑定视图。

```tsx
registerView(contracts.scoreChip, ({ props, emit }) => (
  <button type="button" onClick={() => emit("onAdd")}>得分 {props.value}</button>
))
```

运行 `npm run generate` 后检查[模型系统消息](../prompts/generated.txt)、[组件参考](components.md) 和 [Playground 清单](playground.json)。重启服务，在 [Playground](http://127.0.0.1:5173/#playground) 搜索 `x-score`，点击后应显示「得分 1」。使用 `npm run verify` 验证所有已登记示例。

### 定义契约

| 字段 | 用途 |
| --- | --- |
| `name` | 唯一的 DIL 标签，区分大小写。建议用小写和短横线，避免与回答内声明的函数重名。 |
| `description`、`category` | 描述用于模型和文档。分类决定 Playground 中的分组，默认归入扩展。 |
| `props` | Zod 对象。建议使用无副作用的同步 JSON 校验，避免改变数据形状的 transform。 |
| `events` | 可选的事件名到 Zod 参数类型的映射。事件以 on 和大写字母开头。无参数用 `z.void()`，有参数可传 JSON。不要传浏览器事件对象。 |
| `render` | 宿主 React 视图。接收 `props`、`children`、`text`、`bound(name)` 与类型推断的 `emit(name, value)`。 |
| `example` | 可独立运行的 DIL 文本，包括所需状态。公开示例必须实际渲染对应标签。会自动出现在 Playground 和文档。 |
| `binding` | 可选的双向绑定，指定 `prop`、`event` 和 `initial`。适用于事件参数可以直接写回属性的控件。见 [rating](../packages/react/src/protocol/catalog/custom.ts)。 |
| `display` | 默认关闭。仅对可安全展示静态数据的组件设为 `true`。纯展示不会绑定事件或执行表达式。组件视图是受信任的宿主代码，需自行约束副作用。 |
| `normalize` | 在校验失败后，按需应用别名、枚举、正文与嵌套的[归一化规则](normalizer.md)。 |
| `minimalProps` | 指定 minimal 展示的可选属性名。公开必填属性始终保留，hiddenProps 优先。 |
| `displayDescription` | 可选。为纯展示详细版 Prompt 提供单独的说明，省略时沿用 description。 |
| `promptExample` | 可选的示例标题。仅为少数有代表性的组件设置，系统消息会额外嵌入对应源码。 |
| `internal`、`hiddenProps` | 内部组件不进入模型、组件文档或 Playground。隐藏属性适用于编译器填充的字段。 |

### 模块加载与兼容

- 协议模块在 Node、浏览器和 Worker 分别加载，只依赖数据与校验逻辑。新增文件时从 [协议入口](../packages/react/src/protocol/catalog/index.ts) 引入契约，从对应 React 入口加载视图。
- `render` 仅在单进程便利 API `defineComponent` 中和配置一起提供。共享契约使用 `registerView` 单独绑定。注册句柄的 `unregister()` 仅影响当前进程。
- 开发和构建会同步生成文件，提交前运行 `npm run docs:check`。

## 验证与故障排查

第一次运行浏览器测试前，若没有匹配版本的 Chromium，执行 `npx playwright-core install chromium`。`npm run verify` 会启动不带模型密钥的本地服务，不占用已有开发端口。结果在 `output/playwright/` 和 `output/evaluation-offline.json`。

已有离线服务可用 `UI_URL=http://127.0.0.1:5182 npm run browser` 指定地址。使用 `IUI_TEST_IMAGES=1 npm run browser` 还会授权一次真实 Wikimedia 查询。浏览器测试会拒绝启用计费模型的服务。完整验证会自动使用隔离的离线服务。

| 现象 | 先检查 |
| --- | --- |
| 回答退回 Markdown | 打开回答的「诊断」，查看未闭合标签、重复声明和属性校验错误 |
| 修改了规则但生成结果没变 | 运行 `npm run --silent prompt`，确认内容已组装，并重启服务 |
| 回放结果不一致 | 在计费回答底部先选择「回放原编译产物」，再流式重播。参见 [计费回归测试](../tests/billing.test.ts) |
| 修改组件后检查失败 | 重建组件参考，并核对 [Prompt 测试](../tests/prompt.test.ts) 是否仍能触发示例事件 |
| 端口被占用 | 通过 PORT 指定空闲端口。核对浏览器 URL 和测试的 UI_URL |
