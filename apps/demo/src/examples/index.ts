export const examples = [
  {
    id: "stars",
    title: "星轨是如何形成的？",
    question: "为什么星轨是弧形的？能用动画演示一下吗？",
    match: /星|曝光|天文|star/i,
  },
  {
    id: "runs",
    title: "最近 8 次 5 公里跑步分析",
    question: "画出我最近 8 次跑 5 公里的用时变化。",
    match: /跑步|5\s*(公里|k)|配速|run/i,
  },
  {
    id: "bagels",
    title: "按份数换算贝果配方",
    question: "把 3 个贝果的配方换算成 7 个，份量可以调整吗？",
    match: /配方|贝果|面包|烘焙|bagel|recipe/i,
  },
  {
    id: "time",
    title: "旧金山和伦敦的时差",
    question: "我在旧金山，朋友在伦敦，我们每天有多少时间都醒着？",
    match: /时间|时差|伦敦|timezone|旧金山/i,
  },
  {
    id: "tasks",
    title: "产品发布前的检查清单",
    question: "帮我做一个可以勾选的产品发布清单。",
    match: /清单|待办|任务|checklist/i,
  },
  {
    id: "diff",
    title: "对比两版发布通知",
    question: "这两版发布通知有什么不同？",
    match: /文稿|修改|版本|通知|对比|diff/i,
  },
  {
    id: "sale",
    title: "烘焙义卖收入计算",
    question: "义卖每块饼干卖 5 元，成本 2 元，怎么估算利润？",
    match: /利润|义卖|饼干|sale/i,
  },
  {
    id: "clap",
    title: "三对二交叉节奏练习",
    question: "如何练习左手两拍、右手三拍的交叉节奏？",
    match: /节奏|拍手|交叉|clap/i,
  },
  {
    id: "lab",
    title: "交互实验室",
    question: "演示异步图片、状态联动和隔离 HTML。",
    match: /实验室|沙箱|html|图片/i,
  },
  {
    id: "summary",
    mode: "display" as const,
    title: "本周订单简报",
    question: "用卡片和柱状图展示本周五个工作日的订单量。",
    match: /订单|简报|周报|趋势|report/i,
  },
  {
    id: "billing",
    title: "AI 产品计费控制台",
    question: "做一个可交互的 AI 产品计费控制台。",
    match: /计费|控制台|billing|智能界面/i,
  },
];
