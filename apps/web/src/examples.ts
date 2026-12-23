import { standardNames } from "@intelligent-ui/react/protocol";
import { tracking } from "./portfolio";
import { samples } from "./samples";
export const presets: Record<
  string,
  { name: string; source: string; interactive?: boolean }
> = {
  basic: {
    name: "Project update",
    source: `## Launch checklist

The preview is ready for review.

<Card gap="m">
  <CardHeader title="Website launch" subtitle="3 of 4 milestones complete"/>
  <Progress label="Project progress" value={75}/>
  <Accordion>
    <AccordionItem value="next" trigger="What's left?">
      <TextContent text="Review the mobile layout before publishing."/>
    </AccordionItem>
  </Accordion>
  <Buttons>
    <Button label="Approve" action={["approve"]}/>
    <Button label="Request changes" variant="secondary" action={["revise"]}/>
  </Buttons>
</Card>`,
  },
  enhanced: {
    name: "Sales and feedback",
    source: `## Weekly sales

We sold **157 cups** in three days.

<Card>
  <CardHeader title="Daily volume" subtitle="Cups sold"/>
  <BarChart labels={["Mon","Tue","Wed"]}>
    <Series category="Cups" values={[40,55,62]}/>
  </BarChart>
  <TextContent text="Which drink should we feature next?"/>
  <RadioGroup name="drink">
    <RadioItem label="Oolong" value="oolong" description="Roasted tea"/>
    <RadioItem label="Jasmine" value="jasmine" description="Floral tea"/>
  </RadioGroup>
</Card>`,
  },
  portfolio: {
    name: "Portfolio chart",
    source:
      '<Card gap="m">\n  <Portfolio\n    title="Portfolio value"\n    balance={24860}\n  />\n  <Separator />\n  <TextContent text="Choose a period to compare performance." />\n  <Button label="View statement" />\n</Card>',
  },
  mixed: {
    name: "Markdown + UI",
    source: [
      "## Weekly sales",
      "",
      "We sold **157 cups** across three days. Wednesday was the busiest day.",
      "",
      '<Card gap="m">',
      '  <CardHeader title="Daily volume" subtitle="Cups sold"/>',
      '  <BarChart labels={["Mon","Tue","Wed"]} series={{"Cups":[40,55,62]}}/>',
      "</Card>",
      "",
      "### Highlights",
      "",
      "- Oolong led with **81 cups**.",
      "- Jasmine accounted for the remaining *76 cups*.",
    ].join("\n"),
  },
  shorthand: {
    name: "Sales · shorthand",
    source: `<Card>
  <CardHeader title="Tea sales" subtitle="Units sold this week"/>
  <BarChart labels={["Mon","Tue","Wed"]} series={{"Units":[40,55,62]}}/>
  <Table columns={["Tea","Units"]} rows={[["Oolong",81],["Jasmine",76]]}/>
  <Form name="report" submit="Send report">
    <Input name="email" type="email" label="Email"/>
    <Select name="frequency" label="Frequency" options={["Daily","Weekly"]}/>
  </Form>
</Card>`,
  },
  composed: {
    name: "Sales · composed",
    source: `<Card>
  <CardHeader title="Tea sales" subtitle="Units sold this week"/>
  <BarChart labels={["Mon","Tue","Wed"]}>
    <Series category="Units" values={[40,55,62]}/>
  </BarChart>
  <Table>
    <Col label="Tea" data={["Oolong","Jasmine"]}/>
    <Col label="Units" data={[81,76]}/>
  </Table>
  <Form name="report">
    <FormControl label="Email">
      <Input name="email" type="email"/>
    </FormControl>
    <FormControl label="Frequency">
      <Select name="frequency">
        <SelectItem label="Daily" value="Daily"/>
        <SelectItem label="Weekly" value="Weekly"/>
      </Select>
    </FormControl>
    <Buttons><Button label="Send report"/></Buttons>
  </Form>
</Card>`,
  },
  shipment: { name: "Custom shipment", source: tracking },
  orders: {
    name: "Order tracker",
    source:
      '<Card>\n  <CardHeader title="Order #0412" subtitle="Expected on Friday" />\n  ' +
      tracking +
      '\n  <Progress label="Delivery" value={72} />\n  <Button label="Track order" />\n</Card>',
  },
  newsletter: {
    name: "Signup form",
    source:
      '<Card>\n  <CardHeader title="The weekly brief" subtitle="One useful idea every Thursday."/>\n  ' +
      samples.Form +
      "\n</Card>",
  },
  recovery: {
    name: "Repair a response",
    source:
      '<Card>\n  <TextContent size="large">Recent orders</TextContent>\n  <ListBlock variant={number}>\n    <ListItem title="Trail shoes" subtitle="In transit" />\n    <ListItem title="Day pack" subtitle="Delivered" />\n  </ListBlock>\n</Card>',
  },
  counter: {
    name: "Interactive counter",
    interactive: true,
    source:
      '{@body const [n,setN]=DIL.useState(1)}\n<card title="Counter">\n  <stat label="Units" value={n}/>\n  <button onClick={()=>setN(n+1)}>Add one</button>\n  <button onClick={()=>setN(0)}>Reset count</button>\n</card>',
  },
  coffee: { name: "Coffee cart", interactive: true, source: coffee(80) },
  delivery: {
    name: "Delivery timeline",
    source:
      '<Card><CardHeader title="Order #0412" subtitle="Friday delivery" /><Steps><StepsItem title="Order confirmed" details="Monday · 9:30 AM"/><StepsItem title="Picked up" details="Tuesday · 2:15 PM"/><StepsItem title="In transit" details="Brooklyn sorting center"/></Steps></Card>',
  },
  statement: {
    name: "Monthly statement",
    source:
      '<Card><CardHeader title="May statement" subtitle="Sample account"/><Table><Col label="Entry" data={["Opening balance","Net change","Closing balance"]}/><Col label="Amount" data={["$22,040","+$2,820","$24,860"]}/></Table></Card>',
  },
};
export function coffee(cups: number) {
  return `{@body const [cups,setCups]=DIL.useState(${cups})}
{@body const revenue=cups*5}
{@body const cost=120+cups*2}
<card title="Coffee cart · Daily estimate">
  <row justify="between"><label>Cups sold</label><bold>{cups}</bold></row>
  <slider label="Cups sold" min={0} max={200} step={1} value={cups} onChange={setCups}/>
  <grid columns={3}>
    <stat label="Revenue" value={"$"+revenue}/>
    <stat label="Costs" value={"$"+cost}/>
    <stat label="Profit" value={"$"+(revenue-cost)}/>
  </grid>
  <caption>$5 per cup · $2 per serving · $120 fixed cost</caption>
</card>`;
}
export const opened = [
  ...standardNames,
  "barchart",
  "Portfolio",
  "Shipment",
  "box",
  "card",
  "row",
  "grid",
  "stat",
  "slider",
  "button",
  "bold",
  "label",
  "text",
  "caption",
  "checkbox",
  "stepper",
  "input",
  "notice",
];
