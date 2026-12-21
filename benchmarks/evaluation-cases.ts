export const cases = [
  {
    id: "bagels",
    task: "每个贝果用 75 克面粉。用 stepper 初始 7 个，显示总面粉克数。",
    type: "stepper",
    value: 8,
    expect: "600",
  },
  {
    id: "tasks",
    task: "制作 4 个未完成项目的 checkbox 清单，显示已完成的数量，格式为 0 / 4。",
    type: "checkbox",
    value: true,
    expect: "1 / 4",
  },
  {
    id: "sale",
    task: "义卖每块饼干售价 5 元，成本 2 元。用 slider 调节销量，初始 60，范围 0 到 200，显示毛利。",
    type: "slider",
    value: 75,
    expect: "225",
  },
  {
    id: "time",
    task: "旧金山和伦敦相差 8 小时，使用 slider 选择旧金山的小时，初始 10，范围 0 到 23，显示伦敦时间 HH:00。",
    type: "slider",
    value: 13,
    expect: "21:00",
  },
];
