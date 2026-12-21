# Intelligent UI 研究与验证

## 可确认的行为

[OpenAI 工程文章](https://openai.com/index/how-we-built-intelligent-ui/) 描述了模型混写 Markdown、JavaScript 与 JSX 的方式，流式编译器会暂时闭合组件。隔离运行时执行程序、保存交互状态，宿主负责界面。文章还介绍了异步取图、内联 HTML 和移动端原生渲染。文章没有公布完整编译器、训练提示词或全量组件契约，也没有将具体 JS 引擎限定为 QuickJS。

检查 [ChatGPT 公开首页](https://chatgpt.com/) 引用的前端资源，构建标识前缀为 `aad6e851`。以下观察限定于该次构建。未调用登录后的会话接口，未使用账号凭证。

| 公开前端模块 | 能确认的线索 | 本项目对应位置 |
|---|---|---|
| [505159](https://chatgpt.com/cdn/assets/startup-v2/optimized/assets/505159.fb53512515.js) | 读取 `model_dil_v2.fallbackMarkdown` 和版本字段，存在组件依赖处理 | 编译结果带降级文本，运行失败时显示 |
| [344106](https://chatgpt.com/cdn/assets/startup-v2/optimized/assets/344106.e81f7d6594.js) | 处理 `source_format`、`model_dil_v2`、`view_state` 等元数据 | 消息结构和局部状态分离 |
| [405789](https://chatgpt.com/cdn/assets/startup-v2/optimized/assets/405789.0a1654094a.js) | 读取 `appData.opGenui`，发送时设置 `genui_state_snapshots` | 使用 JSON 快照交给下轮回答 |

在该构建的 `405789` 模块中，快照选择函数查找最近符合条件的助手消息，优先取本地状态，再尝试该消息的元数据。返回值为 `[]` 或 `[{message_id,root}]`。公开抓包只有空数组。服务端怎样把非空快照呈现给模型仍未公开，本项目采用[可替换的注入策略](packages/react/src/server/state-injection.ts)。

宿主元素上的 `data-d-component`、Runner 协议和具体的请求样式还参考了 [Disdjj 的公开抓包分析](https://github.com/Disdjj/intelligent-ui-demo/blob/33297b8/ANALYSIS.md)。这些是单次会话样本，不能外推成所有 ChatGPT 版本的规范。

## 五个开源项目分别解决了什么

| 对照项目 | 关键源码与观察 | 实现选择 |
|---|---|---|
| [libre-intelligent-ui · c356cf5](https://github.com/tanabe1478/libre-intelligent-ui/tree/c356cf5/src) | compiler 用 Acorn 和 Sucrase，保留已完成的块。engine 在 QuickJS 中计算，protocol 用树地址、版本和 set/order 补丁。[Android LibreView](https://github.com/tanabe1478/libre-intelligent-ui/tree/c356cf5/android) 展示同一协议的原生映射 | 本项目使用 Acorn 和 esbuild，缓存闭合子树与表达式。每条回答有常驻的 QuickJS 上下文，Worker 基于版本号发送树补丁。Android 渲染器仍在范围外 |
| [foldrender-iui · cd0938f](https://github.com/SunflowersLwtech/foldrender-iui/tree/cd0938f) | lexer、compile 和 components 提供 `%%js`、声明式控件和组件默认值。[提示词与评测](https://github.com/SunflowersLwtech/foldrender-iui/tree/cd0938f/eval/runner) 分开比较 Markdown、卡片、HTML 和 IUI | 支持部分 `%%js` 和 bind 语法。提示词给出组件签名和回调示例。本地基准与多模型评测分别运行，未复测该项目的模型得分 |
| [intelligent-ui-demo · 33297b8](https://github.com/Disdjj/intelligent-ui-demo/tree/33297b8) | 同一回答有源码、程序、常量池、降级文本、状态请求和 SSE。能分别校验解析、执行和协议 | 用一套引擎运行原编译产物及本地生成程序。使用相同操作序列比较可见行为和状态 |
| [json-render · de53b44](https://github.com/vercel-labs/json-render/blob/de53b44/packages/core/src/types.ts) | SpecStream 将 JSON Patch 应用到累积 spec，React 通过注册表与绑定路径解析元素 | 使用可序列化的节点和路径补丁，宿主只处理认识的组件。保留 DIL 的 JS 闭包，不直接消费 json-render spec |
| [mdocui · ba7c64a](https://github.com/mdocui/mdocui/blob/ba7c64a/packages/core/src/parser.ts) | tokenizer 与解析栈区分 Markdown 和 Markdoc 控件，合并相邻段落，允许组件注册、属性和提示词复用 | Markdown 交给 GFM 渲染，代码围栏不执行，界面标签走独立路径。没有实现 Markdoc 标签协议 |

## 回放依据

[原始样本目录](https://github.com/Disdjj/intelligent-ui-demo/tree/33297b8/artifacts) 中的源码、常量、降级文本和编译程序放在 `fixtures/`，保留 [MIT 声明](fixtures/LICENSE)。编译程序使用 `.js.txt` 后缀，作为字符串交给 QuickJS。应用使用独立的 Intelligent UI 标识和 Lucide 图标。样本常量中的 UUID 已替换为一致的本地资源编号，详情见 [NOTICE.md](NOTICE.md)。该演示独立开发，与 OpenAI 无隶属关系。

[抓包文件](https://github.com/Disdjj/intelligent-ui-demo/tree/33297b8/captures) 的记录 295 包含 207 条 delta。`fixtures/billing.sse.gz` 仅保留第 7 到 206 条的回答正文、程序、常量、降级文本、诊断、依赖和状态相关字段。移除了不必要的身份、请求、引用和宿主元数据。原样本在一处横跨分片的四字符名称上与其最终脱敏源码不同，按最终文件统一了化名，分片长度不变。回放使用固定时间间隔。

首帧带初始程序，此后有 134 次程序替换。部分事件省略与上次相同的操作和路径。对象 append 合并键值，数组 append 拼接元素，文本 append 追加字符串。测试逐条重建并执行 135 个不同程序，核对最终源码、原始程序和常量。业务用例另外校验初始 15 个语义键，试扣一轮、充值后钱包余额分别为 229 和 729，重置后为 250。

## 实现边界

| 模块 | 已实现 | 边界 |
|---|---|---|
| 编译器 | 每条流保留游标、AST 栈、常量池、已闭合子树和表达式缓存。使用 Acorn 识别 JS 词法边界，含 JSX 的片段由 esbuild 降级。预览临时闭合标签，坏表达式和错位标签产生诊断 | 仍然输出完整可执行程序。支持追加式输入，任意位置的编辑通过新建会话编译。未实现完整 MDX 规范 |
| 运行时 | 每条回答的 Worker 持有独立 QuickJS。支持 useState、useReducer、useRef、useMemo、useCallback、useLayoutEffect 和 useEffect，按依赖更新、组件卸载和会话关闭执行清理 | 布局效果在虚拟树阶段执行，无法读取宿主 DOM。中断或验证失败会销毁异常 VM，下一次从最后提交的 JSON 快照恢复。ref 和闭包不能跨故障或刷新持久化 |
| 协调器 | set、props、order 三类操作携带基础版本和新版本。按 key 匹配移动的子树。保留最近 32 帧的控件签名，拒绝不匹配的事件 | 仍在 Worker 内计算完整树，再与上一帧比较。发生缺帧时停止本次执行，重播可建立新版本链 |
| 组件 | 70 个标准组件和 43 个兼容标签共用协议契约，React 单独绑定视图。113 个公开标签提供可运行示例，markdown 与 MemoryCite 仅供内部使用。属性与事件通过 Zod 校验 | 目录没有覆盖 ChatGPT 全部私有组件。样本的引用组件仍省略。运行时新增的 React 组件只在当前宿主生效 |
| 模型 | 以组件目录生成提示词，提供声明、控件、权限和示例约束。可对多个兼容模型执行同一套用例 | 本次未配置模型密钥，仅验证模拟接口和评测工具，未做真实模型排名 |
| 权限 | 联网查图、运行脚本、模型请求写入剪贴板分别授权。权限可以撤销。记录最近 100 条时间、能力和结果，界面展示最近 10 条 | 权限开关和记录仅在当前页面生效，没有持久化审计或多租户认证。没有接受独立生产安全审计 |
| HTML | 单独 Worker 和 32 MiB QuickJS 环境，LinkeDOM 负责虚拟文档。仅清洗后的受限内容进入无脚本 iframe，转发点击、输入和变更事件 | 仅支持基础 DOM 和同步内联脚本。无任意网络、浏览器存储、定时器、WebGL 或外部脚本。隔离设计参考 [MDN iframe sandbox](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe#sandbox) |
| 图片 | 组件挂载后异步查询本地图库。联网需点击允许，后端通过 [MediaWiki Imageinfo](https://www.mediawiki.org/wiki/API:Imageinfo) 取得缩略图，只允许指定 Wikimedia 域名。按查询合并请求、取消过期订阅、更新对应占位 | 改动仅作用于宿主资源槽，图片服务返回的数据不传给模型 JS。外部服务仍可能超时或限流 |

## 重构前的参考基准

以下数值来自上一轮验证，用于后续对照。当前测试范围和复验命令见[开发指南](docs/development.md)。

- 在临时目录用锁文件执行离线全新安装，29 项测试、TypeScript 检查、生产构建、离线评测和基准全部完成。npm audit 在本次检查中报告 0 个已知依赖漏洞。Vite 对主包和按需启动的 HTML Worker 报告体积提示。
- Chromium 在 1440×960 和 390×844 下完成验证。覆盖星轨、真实计费 SSE、流中交互、刷新恢复、剪贴板拒绝、HTML 计数器、运行中撤权、远程图片加载、源码编辑和状态回灌。手机验证使用浏览器视口。
- 本机按每 64 个 UTF-16 代码单元切分，10 个样例共提交 449 帧，跳过 0 帧。计费样本使用一个 VM，367 帧，93 次表达式缓存命中。首个控件在第 5,248 个代码单元出现。每次增量编译、执行、生成与应用补丁的合计耗时中位数为 2.27 ms，P95 为 3.33 ms。
- 同一轮计费样本的补丁 JSON 累计字节数约为完整帧 JSON 累计字节数的 1.4%。该指标比较 Worker 消息载荷，不包含 SSE、模型生成、网络、真实结构化克隆或浏览器布局绘制。
- 多模型评测已通过本地兼容接口模拟两种模型标识和四个任务，共八次调用。另有四个静态反例均被正确拒绝。
