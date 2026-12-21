import { question, type Report } from "./comparison";

// Each family contributes five independent requests, one at each list length.
// Paired families have opposite button assignments for every list length.
const families = [
  ["订单总览", "已完成 待支付 待发货 运输中 已退款", "128 27 42 19 3"],
  ["咖啡店", "收入 成本 原料 包装 配送", "¥310 ¥120 ¥60 ¥23 ¥15"],
  ["工作日销量", "周一 周二 周三 周四 周五", "18 24 22 28 36"],
  ["活动报名", "已报名 余位 候补 取消 签到", "190 10 0 7 151"],
  ["本月支出", "餐饮 交通 购物 房租 其他", "¥862 ¥231 ¥399 ¥3500 ¥95"],
  ["课程进度", "物理 化学 数学 英语 历史", "65% 82% 91% 73% 100%"],
  ["库存盘点", "红茶 绿茶 乌龙茶 白茶 黑茶", "203 54 0 39 120"],
  ["广告渠道", "搜索 展示 视频 社交 邮件", "12.5% 2.3% 7.8% 9.2% 5.1%"],
  ["书店周报", "新书 热销 再版 预订 缺货", "47 12 9 101 3"],
  ["门店客流", "东区 南区 西区 北区 中区", "1034 582 1642 1298 440"],
  ["出行里程", "步行 骑行 地铁 公交 自驾", "3.2km 8km 16.5km 4km 0km"],
  ["项目工时", "调研 设计 开发 测试 发布", "4h 12h 34h 9h 2h"],
  ["工单统计", "待分派 处理中 已解决 已关闭 已升级", "17 25 316 200 6"],
  ["本周跑量", "周一 周二 周三 周四 周五", "3.5 0 5 8.2 6"],
  ["月度环比", "新增 复购 退款 流失 访问", "8% 2.5% -1.4% -3% 12%"],
  ["团队预算", "培训 差旅 软件 设备 办公", "¥1800 ¥2300 ¥920 ¥5600 ¥427"],
  ["API 用量", "GET POST PUT PATCH DELETE", "12005 4502 540 301 0"],
  ["会员等级", "普通 银卡 金卡 白金 黑卡", "1500 300 98 45 7"],
  ["仓库温度", "A区 B区 C区 D区 E区", "-18°C -5°C 0°C 4°C 22°C"],
  ["调查结果", "满意 中立 不满意 未回答 其他", "71% 18% 7% 3% 1%"],
] as const;

export const reliabilityCases = families.flatMap(
  ([title, labels, values], family) => {
    const data = values.split(" ");
    const rows = labels
      .split(" ")
      .map((label, i): [string, string] => [label, data[i]]);
    return Array.from({ length: 5 }, (_, i) => {
      const size = i + 1;
      const task: Report = { title, rows: rows.slice(0, size) };
      if ((family + Math.floor(i / 2)) % 2 === 1) task.button = "查看详情";
      return {
        id: "T" + String(family * 5 + size).padStart(3, "0"),
        size,
        task,
        user: question(task),
      };
    });
  },
);

// Interleave families and sizes, retaining a repeatable order.
export const orderedCases = Array.from(
  { length: 100 },
  (_, i) => reliabilityCases[(i * 37) % 100],
);
