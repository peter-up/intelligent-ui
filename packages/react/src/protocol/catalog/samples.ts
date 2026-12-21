// Real, composable examples. Child-only roles are demonstrated inside their
// semantic parent so previews exercise the complete composition.
const samples: Record<string, string> = {};
function demo(names: string, source: string) {
  for (const name of names.split(" ")) samples[name] = source;
}
demo(
  "Card CardHeader TextContent",
  '<Card gap="m"><CardHeader title="Project progress" subtitle="This week"/><TextContent text="8 tasks completed" size="large-heavy"/></Card>',
);
demo(
  "MarkDownRenderer",
  '<MarkDownRenderer textMarkdown="**Weekly update** · 8 tasks completed." />',
);
demo(
  "Callout",
  '<Callout variant="success" title="Saved" description="Changes saved to your draft."/>',
);
demo(
  "TextCallout",
  '<TextCallout variant="info" title="Tip" description="Select the title to expand this section."/>',
);
demo("CodeBlock", '<CodeBlock language="ts" codeString="const total = 24"/>');
demo("Image", '<Image alt="Mountain view" src="/ridge.webp"/>');
demo("ImageBlock", '<ImageBlock src="/sky.webp" alt="night sky"/>');
demo(
  "ImageGallery",
  '<ImageGallery images={[{"src":"/ridge.webp","alt":"Mountain view"},{"src":"/sky.webp","alt":"night sky"}]}/>',
);
demo(
  "Separator",
  '<Card><Heading text="Afternoon"/><Separator/><TextContent text="Team review"/></Card>',
);
for (const type of [
  "HorizontalBarChart",
  "RadarChart",
  "AreaChart",
  "LineChart",
  "BarChart",
]) {
  demo(
    type,
    `<${type} labels={["Jan","Feb","Mar","Apr","May"]}><Series category="Orders" values={[20,35,29,48,40]}/><Series category="Deliveries" values={[10,21,15,31,38]}/></${type}>`,
  );
}
samples.Series = samples.LineChart;
for (const type of ["PieChart", "RadialChart", "SingleStackedBarChart"])
  demo(
    type,
    `<${type} labels={["Direct","Partners","Other"]} values={[50,30,20]}/>`,
  );
demo(
  "ScatterChart ScatterSeries Point",
  '<ScatterChart xLabel="Hours" yLabel="Units"><ScatterSeries name="Sample"><Point x={1} y={3}/><Point x={2} y={6}/><Point x={3} y={5}/></ScatterSeries></ScatterChart>',
);
demo(
  "Table Col",
  '<Table><Col label="Product" data={["Black tea","Green tea"]}/><Col label="Units sold" type="number" data={[128,75]}/><Col label="Action" type="action" data={["View","View"]}/></Table>',
);
demo("TagBlock", '<TagBlock tags={["Available","Delivery available"]}/>');
demo(
  "Form Buttons FormControl Button Input",
  '<Form name="signup"><FormControl label="Email" hint="We will send a confirmation email"><Input type="email" name="email" placeholder="name@example.com"/></FormControl><Buttons><Button label="Subscribe" action={["subscribe"]}/></Buttons></Form>',
);
demo("TextArea", '<TextArea name="notes" rows={3} placeholder="Add a note"/>');
demo(
  "Select SelectItem",
  '<Select name="period" placeholder="Select a period"><SelectItem label="This week" value="week"/><SelectItem label="This month" value="month"/></Select>',
);
demo("DatePicker", '<DatePicker name="arrival" mode="range"/>');
demo(
  "Slider",
  '<Slider name="amount" label="Quantity" variant="discrete" min={1} max={100} value={[42]}/>',
);
demo(
  "CheckBoxGroup CheckBoxItem",
  '<CheckBoxGroup name="notifications"><CheckBoxItem name="mail" label="Email" description="Weekly"/><CheckBoxItem name="app" label="In-app notifications" description="Real time"/></CheckBoxGroup>',
);
demo(
  "RadioGroup RadioItem",
  '<RadioGroup name="delivery" defaultValue="today"><RadioItem label="Today" description="Same-day delivery" value="today"/><RadioItem label="Tomorrow" description="Next-day delivery" value="tomorrow"/></RadioGroup>',
);
demo(
  "Steps StepsItem",
  '<Steps><StepsItem title="Confirm order" details="Check your shipping address"/><StepsItem title="Ship" details="Expected tomorrow"/></Steps>',
);
demo(
  "Tabs TabItem",
  '<Tabs><TabItem value="overview" trigger="Overview"><TextContent text="12 completed"/></TabItem><TabItem trigger="Details" value="details"><TextContent text="3 remaining"/></TabItem></Tabs>',
);
demo(
  "Carousel",
  '<Carousel><Card><Heading text="Plan A"/></Card><Card><Heading text="Plan B"/></Card></Carousel>',
);
demo("Slice", '<Slice category="Direct traffic" value={32}/>');
demo("Label", '<Label text="Delivery method"/>');
demo(
  "SwitchGroup SwitchItem",
  '<SwitchGroup name="preferences"><SwitchItem label="Receive messages" name="messages" defaultChecked/></SwitchGroup>',
);
for (const [type, item] of [
  ["Accordion", "AccordionItem"],
  ["SectionBlock", "SectionItem"],
]) {
  demo(
    type + " " + item,
    `<${type}${type === "SectionBlock" ? " isFoldable" : ""}><${item} value="methods" trigger="How does shipping work?"><TextContent text="Orders ship the next day."/></${item}></${type}>`,
  );
}
demo("Tag", '<Tag text="Live" variant="success"/>');
demo(
  "FollowUpBlock FollowUpItem",
  '<FollowUpBlock><FollowUpItem text="Analyze by month"/><FollowUpItem text="View details"/></FollowUpBlock>',
);
demo(
  "ListBlock ListItem",
  '<ListBlock variant="number"><ListItem title="Check stock" subtitle="32 units left" actionLabel="View"/><ListItem title="Confirm restock" subtitle="Next Monday"/></ListBlock>',
);
demo(
  "Alert",
  '<Alert variant="warning" title="Check your details" description="Some fields are missing."/>',
);
demo("Avatar", '<Avatar fallback="AL" alt="Alex Lee"/>');
demo("Badge", '<Badge text="Processing" variant="secondary"/>');
demo("Progress", '<Progress label="Progress" value={72}/>');
demo("PaginationBlock", "<PaginationBlock currentPage={2} totalPages={8}/>");
demo("CalendarBlock", '<CalendarBlock mode="single"/>');
for (const type of ["DialogBlock", "DrawerBlock", "AlertDialogBlock"]) {
  demo(
    type,
    `<${type} triggerLabel="View details" title="Task progress" description="8 tasks completed">${type === "AlertDialogBlock" ? "" : '<Progress label="Progress" value={80}/>'}</${type}>`,
  );
}
demo("Heading", '<Heading text="Monthly goal" level="h2"/>');
demo(
  "Blockquote",
  '<Blockquote text="Our goal today is to finish the prototype." cite="Team notes"/>',
);
demo("InlineCode", '<InlineCode code="npm run dev"/>');
export function standardExample(name: string) {
  const sample = samples[name];
  if (!sample) throw Error("Missing example for " + name);
  return sample;
}
