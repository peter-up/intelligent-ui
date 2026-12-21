# 架构与协议

## 两种执行路径

应用通过 `mode` 选择路径，默认 `interactive`。同一会话可以混用两种回答。每个回答在建立流时固定模式。

- `display` 的服务端只发送原文和状态标记，`metadata.source_format` 为 `display`，没有 `model_dil_v2`。浏览器用[静态解析器](../packages/react/src/display/parse.ts)读取 Markdown 和标注了 `display: true` 的组件，验证属性后交给 React。[扫描器](../packages/react/src/display/scanner.ts)跨分片保留标签、字符串、花括号与代码围栏状态，仅消费追加内容。完整节点保留对象引用，快照只复制开放路径和相关子列表。若前缀被替换，解析器会重建。展示路径不创建 Worker、不上报状态、不注入快照。
- [展示按钮](../packages/react/src/display/actions.ts)按名称查找宿主提供的回调。缺少动作或标签未闭合时按钮禁用。脚本、动态属性、绑定和未开放的标签会报错，界面不会改为执行交互代码。
- `interactive` 使用下图中的编译和沙箱流程。两个模式共享组件定义、主题和 React 视图。

以用户拖动数量滑块为例，初始回答经过下方整条链路。之后的每次拖动只在浏览器中计算。宿主另行保存状态，追问时才把快照加入下一轮模型输入。

```mermaid
flowchart LR
  Source[模型流或示例] --> Compiler[增量编译]
  Compiler --> SSE[消息补丁]
  SSE --> Client[浏览器会话]
  Client --> VM[Worker 内的 QuickJS]
  VM --> Validate[验证组件树]
  Validate --> Diff[版本化树补丁]
  Diff --> React[React 渲染]
  React -->|控件事件| Client
  Client -->|保存快照| Storage[浏览器和本地服务]
```

### 局部恢复与复用

`DisplayParser.write(chunk)` 只接收新的片段。`snapshot()` 返回当前树，`finish()` 处理末尾并关闭解析器。调用方应按只读方式使用返回的节点。React 的独立入口会为并发渲染复制尚未闭合的路径，已完成组件仍可利用 `memo` 跳过渲染。快照复制、对比、Markdown 与 React 更新仍有成本，尤其是同级节点极多或持续增长的单段正文。

- 半个标签与异步视图显示加载占位。错位的结束标签会产生诊断，未闭合容器尽量保留已完成的子节点。损坏标签和无效属性使用局部错误提示，未完成的按钮无法执行。
- 每个 React 组件都有独立的错误边界。组件抛出渲染异常时保留其他节点，节点更新后可重新尝试。宿主事件和异步代码的异常由应用处理。
- 协议先校验每个节点的属性和单输入槽。通过时直接保留，失败时只尝试修复不合法的部分并重新校验。见 [Normalizer](normalizer.md)。
- 开发期的 `parseDisplay(source)` 默认严格校验。展示入口默认局部恢复，可通过 `strict` 开启严格校验。脚本指令、状态控制流和超过限制的输入仍会中止解析，不会转入交互模式。
- 应用可用 `components` 指定组件。服务端把名单放入首帧，客户端与自身名单取交集，纯展示在解析时检查，交互模式在每次生成 Worker 帧时检查。普通 Markdown 保留。按钮动作使用单独的宿主函数映射。

## 代码边界

| 目录 | 责任 |
| --- | --- |
| [src/server](../packages/react/src/server) | 配置、路由、样本回放、模型请求和 SSE 生成 |
| [src/compiler](../packages/react/src/compiler) | 扫描混排文本、维护 AST、转换 JS 和 JSX、生成程序 |
| [src/protocol](../packages/react/src/protocol) | 前后端共享类型、SSE 解码、树比较及应用 |
| [src/runtime](../packages/react/src/runtime) | Worker 连接、沙箱、虚拟树验证、钩子和回调 |
| [src/normalizer](../packages/react/src/normalizer) | [声明式容错与修复诊断](normalizer.md)，展示增量解析与交互帧共用 |
| [src/protocol/catalog](../packages/react/src/protocol/catalog) | 契约、属性与事件校验、标准目录和示例 |
| [src/adapters/shadcn](../packages/react/src/adapters/shadcn) | 默认组件视图、主题及宿主动作 |
| [src/components](../packages/react/src/components) | React 绑定与兼容标签视图 |
| [src/renderer](../packages/react/src/renderer) | React 渲染、控件、图表、HTML、图片、权限与扩展 |
| [src/react](../packages/react/src/react) | React 流式会话 Hook、渲染入口与可嵌入样式 |
| [src/app](../apps/demo/src/app) | 对话导航、回答生命周期、编辑器、本地存储 |
| [src/examples](../apps/demo/src/examples) · [fixtures](../fixtures) | 应用示例与独立的抓包回归样本 |
| [prompts](../prompts) | 模型写作规则和生成的系统消息 |

## 一份组件定义如何生效

[共享入口](../packages/react/src/protocol/catalog/index.ts) 加载布局、文本、输入、媒体及自定义组件。标签由 [defineComponent](../packages/react/src/protocol/catalog/define.ts) 声明，React 侧用 [registerView](../packages/react/src/components/define.ts) 绑定视图。参见 [Headless 接入](headless.md)。各进程通过导入同一份源码建立本地目录，模型无权修改目录。

- 服务端用 [reference.ts](../packages/react/src/protocol/catalog/reference.ts) 提取公开属性、事件与示例，生成 Prompt、Markdown 和 JSON。Playground 直接读取相同的定义，编辑后使用独立的回答会话，预览状态不写入聊天历史。
- Worker 将声明的绑定规则送入 QuickJS，回调仍留在虚拟机内。根据上一次成功提交的树定位事件目标，校验参数后才调用回调。HTML 与剪贴板仍受独立权限控制。
- React 根据标签查找定义，递归渲染子节点，把事件转为带目标标识的消息。组件实现留在宿主，模型只提供 DIL。未知标签显示子内容或标签占位。

## 一条回答的生命周期

1. [server.ts](../apps/demo/server.ts) 加载环境并启动服务。[conversation.ts](../apps/demo/src/server/conversation.ts) 校验输入，决定使用原始抓包、编辑器源码、本地示例还是在线生成。只有自由问答且已配置密钥时才调用模型。
2. [stream.ts](../packages/react/src/server/stream.ts) 为每条交互回答创建一个 [Compiler](../packages/react/src/compiler/index.ts)。它将新文本推入扫描器。已闭合的子树和转换后的表达式可复用。预览只临时闭合未完成的组件，输出仍是当前完整程序。流式过程中解析失败时保留上一帧。
3. [useAnswer](../apps/demo/src/app/useAnswer.ts) 负责对话历史、状态持久化和重播。它与 Playground 共用 [useUIStream](../packages/react/src/react/useUIStream.ts)。[会话控制器](../packages/react/src/runtime/session.ts) 解码消息，把程序和首次恢复的状态交给 [Worker 连接](../packages/react/src/runtime/client.ts)。SSE 结束和 Worker 确认最后一次渲染是两个时刻。停止生成会中止请求，离开回答时另行销毁 Worker。
4. [Engine](../packages/react/src/runtime/engine.ts) 为当前回答维护常驻的 QuickJS 上下文。模型程序和回调只在虚拟机内执行。挂载、依赖变化和卸载时处理 Hook 清理。执行中断或验证失败会销毁异常 VM，下次从上一次成功提交的 JSON 恢复。闭包和 ref 无法跨故障或刷新保留。
5. [Worker](../packages/react/src/runtime/worker.ts) 比较前后两棵树，宿主应用补丁并保留未改动子树的对象引用。[Renderer](../packages/react/src/renderer/Renderer.tsx) 用同一套 key 规则协调 React 组件。控件事件携带目标、值和已显示的版本。近 32 帧内只有签名一致的目标能沿用较早的事件。

## 状态快照与模型注入

浏览器向 `POST /api/conversation` 提交的问题和界面状态示例如下。完整对话历史由独立的 `history` 字段传输。

```json
{
  "question": "现在每人多少钱？",
  "genui_state_snapshots": [
    {
      "message_id": "answer-123",
      "root": { "people": 6, "foodCost": 80, "venueCost": 360 }
    }
  ]
}
```

1. [快照选择](../packages/react/src/protocol/snapshots.ts) 和历史窗口相互独立。保留最近至多五轮历史，只读取上一条回答的状态。首轮、无状态回答或本地重播发送空数组，不会回溯更早的控件。
2. [服务端入口](../apps/demo/src/server/conversation.ts) 接受按时间从旧到新排列的候选项，仅使用末项。明示的 `root` 优先，包括空对象。仅传消息 ID 时读取同一消息的缓存，未命中就返回空数组。迁移期仍接受旧的 `{id,state}`，混用新旧字段会返回 HTTP 400。单独的 `view_state` 上报接口保持原有 `updates[].state` 契约。
3. [注入策略](../packages/react/src/server/state-injection.ts) 决定模型如何接收状态。`json` 将问题与快照序列化到最后一条 user 消息的 content 中，`none` 只传问题原文并移除相应的系统说明。后者不关闭浏览器状态保存、本地上报或普通对话历史。两种方式都不向系统消息拼接用户状态。
4. [Prompt 调试](../apps/demo/src/app/PromptPanel.tsx) 展示发送时记录的模型请求。旧记录可能包含旧格式，重播及刷新不会改写。

这里对齐的是已观察到的 ChatGPT 前端请求结构。到模型的注入格式由本项目配置，`genui_state_snapshots` 不作为 Chat Completions 的顶层参数。

## Prompt 快照

[prepareGeneration](../packages/react/src/server/model.ts) 在模型请求前构造请求体。对话流首帧的 `metadata.modelRequest` 与上游请求共用该对象，只有模型、流式标记和消息列表。鉴权信息只存在于服务端请求头。快照不进入 QuickJS，也不会作为后续请求的历史消息重复发送。

[调试面板](../apps/demo/src/app/PromptPanel.tsx) 读取浏览器保存的本轮记录。请求快照随本地会话保留，重播时不更新。没有快照时通过 `GET /api/prompt` 读取当前系统模板，不推测旧请求。

## 两种补丁

| 位置 | 结构 | 处理逻辑 |
| --- | --- | --- |
| 服务端到浏览器 | `{p,o,v}` | [消息补丁](../packages/react/src/protocol/stream.ts) 根据路径追加源码或替换编译结果。支持批量操作和省略重复操作、路径的抓包事件。 |
| Worker 或展示解析器到 React | `{base,revision,edits,state?,copy?}` | [树补丁](../packages/react/src/protocol/reconcile.ts) 使用 append 追加子节点、set 替换节点、props 替换属性与事件、order 插入或移动子节点。只接受连续版本。 |

两个模式都通过 `onUpdate` 暴露局部更新。用 [encodeUI 和 decodeUI](../packages/react/src/protocol/codec.ts) 序列化 `{ version: 1, kind: "frame" | "update", data }`，保留整帧作为检查点，之后按顺序调用 `applyUpdate`。每条回答单独计数，从版本 0 开始。缺少补丁时需要重新获取检查点。记录只保存界面数据和事件标识，不包含 VM 或可执行的宿主函数。请勿把不可信来源的记录直接交给组件执行。参见[接入示例](integration.md#sharing-frames-and-patches)。

## 本地接口

所有 POST 请求使用 `application/json`。服务仅监听回环地址。可在项目运行时直接查看流式结果。

```sh
curl -N http://127.0.0.1:5173/api/conversation \
  -H 'Content-Type: application/json' \
  -d '{"example":"bagels","stream":true}'
```

| 方法和路径 | 数据 |
| --- | --- |
| GET `/api/prompt` | 默认返回交互模板。使用 `?mode=display&verbosity=minimal` 获取纯展示最简模板，不包含会话数据。 |
| GET `/api/config` | 当前模型名或 null |
| POST `/api/conversation` | 支持 question、source、example、stream、captured、history 和 genui_state_snapshots，返回 SSE |
| POST `/api/message/:id/dil/view_state` | updates 数组中的 root 状态，服务进程缓存至多 300 条 |
| POST `/api/images` | query 与 online，返回图片、空结果或错误状态 |

## 权限与隔离

- [沙箱策略](../packages/react/src/runtime/sandbox.ts) 控制内存、栈、轮询和执行时长。回答和 HTML 使用两个独立的虚拟机，内存限额分别为 24 MiB 与 32 MiB。Node 通过文件读取，浏览器通过 Vite 原文导入，共用 [session.js](../packages/react/src/runtime/guest/session.js)。不要将该文件作为宿主模块执行。
- [HTML Worker](../packages/react/src/runtime/html.worker.ts) 在虚拟 DOM 上运行脚本。[预览组件](../packages/react/src/renderer/InteractiveHTML.tsx) 过滤标记，再写入不允许运行脚本的 iframe。普通 DIL 不持有宿主 DOM、凭据或联网接口。
- [权限开关](../packages/react/src/renderer/permissions.tsx) 分别控制联网搜图、HTML 脚本、回答请求写入剪贴板。日志只保留操作类别、时间和结果，当前页面内最多保留 100 条并展示最近 10 条。
- 授权联网搜图会把关键词发给 Wikimedia，浏览器随后直接访问允许域名上的缩略图。模型服务会收到历史和快照。此项目没有多租户认证或独立生产安全审计。

更详细的公开证据和兼容范围见 [研究记录](../RESEARCH.md)。
