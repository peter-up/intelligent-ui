import type { DisplayProfile } from "@intelligent-ui/react/protocol";
export function displayExample(profile?: DisplayProfile) {
  if (!profile || profile === "standard") return;
  return `本周完成 **128 单**，周五订单最多。

<Card>
  <CardHeader title="本周订单" subtitle="目标 160 单"/>
  <Progress value={80} label="目标完成率"/>${
    profile === "enhanced"
      ? `
  <BarChart labels={["周一","周二","周三","周四","周五"]}>
    <Series category="订单数" values={[18,24,22,28,36]}/>
  </BarChart>`
      : ""
  }
  <Buttons>
    <Button label="分析趋势" action={["suggest","帮我分析本周订单趋势"]}/>
  </Buttons>
</Card>`;
}
