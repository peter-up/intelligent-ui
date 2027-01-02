# Intelligent UI

**让模型用你自己的 React 组件回答问题。** 用户可以在回复还没生成完时操作滑块、切换图表或填写表单。组件的样式、交互和业务权限由应用控制。

[在线 Playground](https://peter-up.github.io/intelligent-ui/) · [聊天演示](https://peter-up.github.io/intelligent-ui/#/chat) · [v0.1.0 预览版](https://github.com/peter-up/intelligent-ui/releases/tag/v0.1.0) · [接入 React](#接入-react) · [自定义组件](#自定义组件) · [Benchmark](#benchmark) · [English](README.md)

本项目参考了 [OpenAI 的 Intelligent UI 工程文章](https://openai.com/index/how-we-built-intelligent-ui/)，独立实现了 TypeScript 编译器、客户端运行时和 React 适配器，与 OpenAI 无隶属关系。[研究记录](RESEARCH.md)列出了公开资料、样本来源和兼容范围。

**[默认提示词 · GPT-6 Luna](#benchmark)** · 复杂 UI 通过 177/184（96.20%）· 日常展示通过 80/80（100%）· [评测详情与原始数据](benchmarks/v1/default.md)

![在 Playground 左侧编辑组件代码，右侧即时显示可切换时间范围的图表](docs/assets/playground.png)

## Playground

推荐 Node 24，最低 Node 22.13。安装 npm 和 Git 后，在仓库根目录运行以下命令。

```sh
npm ci
npm run build:web
npm run preview:web
```

打开[本地 Playground](http://127.0.0.1:4173/)，无需密钥。

- 改动 `balance={24860}`，观察图表数值。点击 **Replay stream** 重放分片渲染。
- 选择[自定义物流组件](https://peter-up.github.io/intelligent-ui/#/playground/shipment)，切换 **Default** 和 **Custom**，比较同一份模型输出在不同 React 视图中的效果。
- 打开[容错示例](https://peter-up.github.io/intelligent-ui/#/playground/recovery)，对照修复日志和严格校验结果。示例菜单里还有 70 个标准组件。

## 聊天演示

打开[在线 Chat demo](https://peter-up.github.io/intelligent-ui/#/chat)，把咖啡销量从 80 杯调到 120 杯。每杯售价 5 美元、成本 2 美元，每天固定支出 120 美元，利润随滑块从 120 美元变为 240 美元。输入「保本需要多少杯」可查看按当前销量计算的追问结果。点击 **Open in Playground** 即可编辑这条回答的源码。

![聊天中的咖啡摊计算器，拖动滑块即可更新收入、成本和利润](docs/assets/chat-demo.png)

GitHub Pages 构建使用本地样例回答，在浏览器内完成流式渲染与交互，不调用模型。要接入真实模型，另行运行 `npm run dev`，打开[本地聊天服务](http://127.0.0.1:5173/)。按 [.env.example](.env.example) 配置服务端的密钥和模型，真实调用会产生费用。

本地服务还提供[计费控制台流式回放](http://127.0.0.1:5173/#billing)、[交互与状态持久化](http://127.0.0.1:5173/#stars)、[组件目录](http://127.0.0.1:5173/#playground/Card)及[权限实验室](http://127.0.0.1:5173/#lab)。点击回答下的「查看源码」即可检查实际 Prompt 和修复诊断。

## 接入 React

[下载 v0.1.0 预览版 SDK](https://github.com/peter-up/intelligent-ui/releases/download/v0.1.0/intelligent-ui-react-0.1.0.tgz)，也可以执行 `npm run pack:sdk` 在本地打包。把 `intelligent-ui-react-0.1.0.tgz` 放到 React 19 项目目录，然后安装。

```sh
npm install ./intelligent-ui-react-0.1.0.tgz zod
```

```tsx
import { Display } from "@intelligent-ui/react/display"
import "@intelligent-ui/react/styles.css"

export function Message({ text, streaming = false }: {
  text: string
  streaming?: boolean
}) {
  return <Display source={text} streaming={streaming} />
}
```

流式生成期间将累计原文传入 `text`，并将 `streaming` 设为 `true`。生成结束后传入 `false`。模型可以在 Markdown 中嵌入静态标签。使用 `<Display source={text} request={question} />` 传入当前问题，可在输出结束时[恢复清单、投票和缺失的图表序列](docs/integration.md#recovery-with-the-current-question)。Markdown 使用 react-markdown、GFM 和 KaTeX。

```mdx
**本周简报**

<Card>
  <CardHeader title="已发货 128 单" />
  <Badge text="进度正常" />
</Card>
```

| 模式 | 适用场景 | 执行方式 |
| --- | --- | --- |
| Display 纯展示 | 卡片、图表、报告、宿主按钮 | 增量解析静态内容，无需编译器、Worker 或 QuickJS |
| Interactive 交互 | 计算器、筛选、状态追问 | 服务端编译，QuickJS Worker 执行，React 应用版本化更新 |

[接入指南](docs/integration.md)说明了如何使用 `promptFor`、`useUIStream`、组件白名单及事件。可直接参考[咖啡摊完整示例](apps/demo/examples/embed.tsx)。

## 展示组件预设

| 预设 | 组件数量 | System Token | 适用场景 |
| --- | ---: | ---: | --- |
| [Basic 基础](prompts/generated-display-basic.txt) | 8 | 158 | Markdown、确认卡片、进度和折叠详情 |
| [Enhanced 增强](prompts/generated-display-enhanced.txt) | 16 | 273 | 基础能力加图片、柱状图、折线图、单选和多选 |
| [Standard 标准](prompts/generated-display.txt) | 70 | 1,059 | 完整表单、仪表盘、复杂布局 |

从 `@intelligent-ui/react/protocol` 导入 `displayPresets`，服务端调用 `promptFor(displayPresets.basic)`，前端使用 `<Display {...displayPresets.basic} source={text} />`。三档都复用 Display，Interactive 单独保留。上表按 `o200k_base` 统计系统提示词，下面的模型评测使用 Standard。[接入说明](docs/integration.md#display-presets)

## 组件简写

70 个标准组件通过 `defineComponent` 声明子节点与属性规则，共同驱动提示词、校验、归一化和 React 渲染。可以在 Playground 对照[简写](https://peter-up.github.io/intelligent-ui/#/playground/shorthand)和[组合式](https://peter-up.github.io/intelligent-ui/#/playground/composed)。

```mdx
<Form name="report" submit="Send report">
  <Input name="email" type="email" label="Email"/>
  <Select name="frequency" label="Frequency" options={["Daily","Weekly"]}/>
</Form>
```

简写会展开为相同的标准组件树，应用继续控制 UI 和业务动作。详见[子节点契约](docs/child-contracts.md)。[离线语法对比](benchmarks/SHORTHAND.md)中，367 份可完整解析的回答有 334 份缩短，合计减少 **11.9%** 输出 Token。两边使用相同的排版压缩规则并验证树结构完全一致。此结果无法直接推断新模型请求的用量、延迟或成功率。

## 自定义组件

模型输出 `<Shipment city="上海" status="运输中" />`。应用用 `defineComponent` 声明类型和视图，在模块加载时注册一次。

```tsx
import { z } from "zod"
import { defineComponent, Display } from "@intelligent-ui/react/display"

defineComponent({
  name: "Shipment",
  description: "显示包裹目的地和配送状态",
  display: true,
  props: z.object({ city: z.string(), status: z.string() }),
  example: '<Shipment city="上海" status="运输中" />',
  render: ({ props }) => <strong>{props.city} · {props.status}</strong>,
})

export function Tracking() {
  return <Display source={'<Shipment city="上海" status="运输中" />'} />
}
```

使用 `UIProvider` 可以局部覆盖视图。要完整替换设计系统，使用 `@intelligent-ui/react/headless-react`。跨进程时，将[共享契约](docs/headless.md)同时加载到服务端和客户端，在 React 端绑定视图。默认适配器包含 shadcn/ui 和预编译样式。[自定义图表与物流组件源码](apps/web/src/portfolio.tsx)

## Benchmark

### Intelligent UI 最新实测

采用 [Display 默认提示词](prompts/generated-display.txt)、70 个组件和当前渲染器。GPT-6 Luna 对 66 道英文题各生成 4 次，264 次请求全部完成，未重试。每份回答都在 390 和 1,100 像素宽度下检查，并按题目要求复核可见内容和控件。

| 场景 | 任务通过率 | 4/4 | System | 平均输入 | 平均输出 | 平均总量 | 每次成功 Token | 平均延迟 | P95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 复杂 UI | **177/184（96.20%）** | 41/46 | 1,059 | 1,164 | 851 | 2,015 | 2,095 | 5.96 s | 13.15 s |
| 日常展示 | **80/80（100%）** | 20/20 | 1,059 | 1,100 | 54 | 1,154 | 1,154 | 1.24 s | 1.70 s |

4/4 表示四次全部通过的题数，输入已含系统提示词和缓存 Token。与上次重新生成相比，复杂 UI 少通过 1 份，日常展示多通过 3 份。题库参与过开发调优，本次为自动检查与助手复核相结合的内部评测。

运行 `npm run benchmark:default` 可离线复现。[七份失败样本与方法](benchmarks/v1/default.md) · [逐题结果](benchmarks/v1/default-questions.csv) · [指标 CSV](benchmarks/v1/default-summary.csv) · [原始归档](benchmarks/archive/display-default.json.gz)

### 五框架同批对比

本次只重新测试了 Intelligent UI。以下表格保留五框架同批实测数据。[渲染器重放](benchmarks/v1/prompt-types.md#renderer-replay)与[可选精确类型提示词实验](benchmarks/v1/prompt-types.md)单独列出。

**发布候选版实测** 使用 GPT-6 Luna 重新生成了 1,320 份英文回答，全部完成并返回用量。每题每框架独立生成 4 次。五份系统提示词、70 个组件、题库和采样参数与上轮一致。五个框架分别使用自己的协议与 React 渲染路径，共用修复后的 shadcn/ui 视图。渲染器只接收模型输出。所有回答均在 1,100 和 390 像素宽度下检查。

**[mdocUI 0.13.0 重放](benchmarks/v1/mdocui.md)** · 使用同一批原始回复，复杂 UI 双端浏览器检查从 118/184 提升至 184/184。配置 `voidTags` 并复核任务后，复杂 UI 通过数从 112/184 提升至 **182/184（98.91%）**，日常展示保持 **80/80**。下表保留 0.9.2 的原始成绩。

### 复杂 UI · 46 道题，920 次请求

| 框架 | 任务通过 | 4/4 | System | 输入 | 输出 | 总计 | 每次成功 Token | 平均耗时 | P95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Intelligent UI** | 178/184 (96.74%) | 42/46 | 1,059 | 1,164 | 836 | 2,000 | 2,067 | 5.29 s | 11.86 s |
| OpenUI Lang | 168/184 (91.30%) | 36/46 | 3,380 | 3,485 | 922 | 4,407 | 4,827 | 6.36 s | 14.27 s |
| A2UI | 160/184 (86.96%) | 32/46 | 3,228 | 3,333 | 1,124 | 4,457 | 5,125 | 7.68 s | 17.15 s |
| json-render | 158/184 (85.87%) | 26/46 | 8,212 | 8,317 | 2,878 | 11,195 | 13,038 | 15.12 s | 33.05 s |
| mdocui 0.9.2 | 112/184 (60.87%) | 17/46 | 4,390 | 4,495 | 1,037 | 5,532 | 9,088 | 6.92 s | 15.31 s |

Intelligent UI 在本轮通过 178 次，42 道题连续四次通过。与 OpenUI Lang 相比，平均总 Token 少 54.6%。这是同一题集上一次运行的观察值。

### 日常展示 · 20 道题，400 次请求

| 框架 | 任务通过 | 4/4 | System | 输入 | 输出 | 总计 | 每次成功 Token | 平均耗时 | P95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Intelligent UI** | 77/80 (96.25%) | 18/20 | 1,059 | 1,100 | 53 | 1,153 | 1,198 | 1.11 s | 1.48 s |
| OpenUI Lang | 80/80 (100.00%) | 20/20 | 3,380 | 3,421 | 106 | 3,527 | 3,527 | 1.46 s | 1.97 s |
| A2UI | 80/80 (100.00%) | 20/20 | 3,228 | 3,269 | 209 | 3,478 | 3,478 | 2.01 s | 2.81 s |
| json-render | 79/80 (98.75%) | 19/20 | 8,212 | 8,253 | 316 | 8,569 | 8,677 | 2.42 s | 3.59 s |
| mdocui 0.9.2 | 80/80 (100.00%) | 20/20 | 4,390 | 4,431 | 64 | 4,495 | 4,495 | 1.16 s | 1.45 s |

OpenUI Lang、A2UI 和 mdocui 均通过 80/80。Intelligent UI 在 60 份静态回答中全部通过，平均输出 46.75 Token。20 份需要控件或图表的回答通过 17 份。失败为两张缺少数值数组方括号的柱状图和一份不可勾选的 Markdown 清单。

**统计口径** 任务通过要求双端渲染正常并满足可见需求。4/4 表示四次都通过的题数。输入含 System 和缓存 Token。每次成功 Token 包含失败请求的消耗。延迟仅计算生成时间。本轮题目和系统提示词均使用英文。题库参与过调优，由项目助手结合自动检查、匿名证据及截图抽查复核，未开展独立人工评审或后端操作验证。

[完整方法与限制](benchmarks/v1/README.md) · [逐题检查](http://127.0.0.1:4174/v1/) · [本轮原始归档](benchmarks/archive/v1-release.json.gz) · [复现说明](REPRODUCE.md)

### 与上轮对照

Intelligent UI 首轮实测为 174/184 和 79/80。修复后重放首轮原文为 181/184 和 80/80。本轮重新生成得到 178/184 和 77/80。两次实测都使用相同的 1,059 Token 默认提示词。重新采样有波动，不宜将差异全部归因于渲染器。详见[三组对照](benchmarks/v1/README.md#renderer-replay)。

以下历史实验单独列出，不用于 v1.0 的排名。

### SDK 默认提示词和原始回答重放

Display 默认使用 [Markdown 与 UI 混排提示词](prompts/generated-display.txt)。调用 `promptFor({ mode: "display" })` 可直接使用 70 个标准组件。默认采用 **Markdown First，Components When Needed**，正文、标题、列表和简单表格优先用 Markdown，图表和交互按需使用组件。默认 System Prompt 为 1,059 Token，可通过 `displayTemplate: "typed"` 选用 1,100 Token 的精确类型版本。

独立评测使用 20 道新英文题，每题 4 次。新旧两版静态展示均通过 60/60，平均输出从 46.07 降至 44.93 Token。计入控件和图表后，使用同一批原文重放，[两项语法修复](docs/normalizer.md#display-tag-recovery)让 Markdown First 从 75/80 提升到 **79/80（98.75%）**，连续四次都通过的题目从 18/20 增至 19/20。旧版仍为 80/80。剩余的单选投票使用了三个独立的追问按钮，保留原语义。[日常展示报告](benchmarks/everyday/README.md) · [查看双端截图](http://127.0.0.1:4174/everyday.html)。执行 `npm run benchmark:legacy:everyday` 可以单独离线复现。

最初的混排提示词通过 176/184。标签空格修复后，两份站会卡片恢复，重放通过 178/184（96.7%），原 A 组仍为 181/184（98.4%）。另测 60 次日常对话，50 次形式命中，44 次同时通过可用性检查。用当前问题和新版渲染器重放，单独计算的可用性从 46/60 提升至 60/60。[测评详情](benchmarks/MIXED.md) · [逐条对比](http://127.0.0.1:4174/?study=mixed)。可用 `displayTemplate: "preferred"` 选择 C 组模板，或用 `"compatibility"` 选择小写标签目录。交互模式保持原有配置。[体验混排示例](https://peter-up.github.io/intelligent-ui/#/playground/mixed)。

```ts
import { standardNames } from "@intelligent-ui/react/protocol"
import { promptFor } from "@intelligent-ui/react/server"

const system = promptFor({ mode: "display", components: standardNames })
```

修复嵌套标题、图表系列、下拉选项和样式枚举后，用[原来的 368 份 GPT-6 Luna 回答](benchmarks/SDK.md)重新检查桌面和手机。最终任务通过数从 **300 提升至 350**。图表完整性检查发现两份预测图曾截断多余的数据，已纠正这两次误判。

| 原始提示词 | 原任务通过 | 修复后通过 | 四次全过题数 |
| --- | ---: | ---: | ---: |
| SDK Minimal | 177/184 | **181/184（98.4%）** | 41 → 44/46 |
| SDK Compact | 123/184 | **169/184（91.8%）** | 22 → 39/46 |

原始生成使用 1,008 和 524 个系统 Token。混合语法实验使用 1,067 和 644 个系统 Token。运行 `npm run benchmark:sdk:fixed` 可离线复现，或[逐条对比修复前后画面](http://127.0.0.1:4174/?study=sdk#display-fixes)。

### 简写语法实测

[368 份新英文回答](benchmarks/SDK-SHORTHAND.md)中，Minimal 和 Compact 至少使用一处有效简写的比例分别为 90.8% 和 89.1%。平均输出减少 10.9% 和 28.5%，任务通过却降至 **135/184（73.4%）** 和 **106/184（57.6%）**。常见失败包括表单重复声明提交操作。[本地对比](http://127.0.0.1:4174/?study=sdk-v2)可以查看原文、使用位置和旧版得分。

### 每个组件只推荐一种写法

在[固定渲染器的 A/B/C 实验](benchmarks/ABC.md)中，仅 C 新生成 184 次。旧版 A 通过 181/184，平均输出 882 Token。混合语法 B 通过 135/184，平均输出 786 Token。新版 C 通过 166/184，平均输出 716 Token，系统提示为 1,062 Token。[查看逐题对比](http://127.0.0.1:4174/?study=abc)。

### 同一渲染器下的五种英文 Prompt

[独立提示词实验](benchmarks/PROMPTS.md)使用 Intelligent UI Display 重新生成 920 份英文回答。Full 的系统提示为 2,605 Token，最终通过 175/184。去掉说明和示例后，Minimal 使用 1,199 Token，最终通过 167/184，平均总 Token 减少 35.9%。只提供组件名称和简短 SDK 指令时，通过 18/184。[对比五种 Prompt](http://127.0.0.1:4174/?study=prompts)。

对同一批 920 份回答使用新版渲染和修复规则[重放](benchmarks/PROMPTS.md#renderer-update-on-the-same-answers)，新增 30 份任务通过，其中 Full 新增 8 份。生成时使用的仍是原始提示。运行 `npm run benchmark:prompts:fixed` 即可离线验证。

### 独立复现

```sh
npx playwright-core install chromium
npm run benchmark
npm run benchmark:preview
```

在已运行 `npm ci` 的仓库中执行以上命令，离线重放 1,320 份回答，生成 2,640 张截图并核对评审结果。用 `npm run benchmark:ui` 或 `npm run benchmark:everyday` 单独复现一组。打开[独立评测页](http://127.0.0.1:4174/v1/)查看每次的 System Prompt、实际用量、原文及渲染。[复现指南](REPRODUCE.md) · [评测数据](benchmarks/archive) · [评分代码](benchmarks/openui)

## 项目与贡献

[React SDK](packages/react) · [静态演示](apps/web) · [本地对话](apps/demo) · [开发指南](docs/development.md) · [组件参考](docs/components.md) · [架构与协议](docs/architecture.md)

`npm run verify` 运行项目测试，`npm run release:check` 另含发布打包检查。[贡献指南](CONTRIBUTING.md) · [安全说明](SECURITY.md) · [发布清单](docs/release.md) · [MIT 许可证](LICENSE) · [第三方声明](NOTICE.md)
