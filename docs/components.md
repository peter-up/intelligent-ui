# DIL component reference

Generated from the [component definitions](../packages/react/src/protocol/catalog/index.ts). Run `npm run generate` to refresh the prompts, documentation and Playground.

113 public tags. Props show recommended generation types. Runtime schemas can accept additional values. A trailing `?` marks an optional prop. Events with a `void` argument take no value. Binding fields support the `bind` shorthand.

[Using DIL](dil.md) · [Adding components](development.md) · [Playground manifest](playground.json) · [Interactive prompt](../prompts/generated.txt) · [Display prompt](../prompts/generated-display.txt)

## Shared props

`key?:string|number`, `size?:string`, `color?:string`, `background?:string`, `weight?:string`, `width?:string|number`, `height?:string|number`, `flex?:string|number`, `align?:string`, `variant?:string`, `inline?:boolean`, `tabularNums?:boolean`, `disabled?:boolean`, `block?:boolean`, `label?:string`, `title?:string`, `unit?:string`

The validator accepts the shared props where indicated. Each component view determines how to render them.

## Layout and basics

### Card

Styled container. variant: "card" (default, elevated) | "sunk" (recessed) | "clear" (transparent). Always full width. Accepts all Stack flex params (default: di Nested children: children (list) · [Run example](http://127.0.0.1:5173/#playground/Card)

Display mode accepts literal props only.

**Props**  `variant?:card|sunk|clear`, `direction?:row|column`, `gap?:none|xs|s|m|l|xl|2xl`, `align?:start|center|end|stretch|baseline`, `justify?:start|center|end|between|around|evenly`, `wrap?:boolean`

**Children**  content

**Events**  None

```mdx
<Card gap="m"><CardHeader title="Project progress" subtitle="This week"/><TextContent text="8 tasks completed" size="large-heavy"/></Card>
```

### TextContent

Text block. Supports markdown. Optional size: "small" | "default" | "large" | "small-heavy" | "large-heavy". · [Run example](http://127.0.0.1:5173/#playground/TextContent)

Display mode accepts literal props only.

**Props**  `text:string`, `size?:small|default|large|small-heavy|large-heavy`

**Children**  text → text

**Events**  None

```mdx
<Card gap="m"><CardHeader title="Project progress" subtitle="This week"/><TextContent text="8 tasks completed" size="large-heavy"/></Card>
```

### MarkDownRenderer

Renders markdown text with optional container variant · [Run example](http://127.0.0.1:5173/#playground/MarkDownRenderer)

Display mode accepts literal props only.

**Props**  `textMarkdown:string`, `variant?:clear|card|sunk`

**Children**  text → textMarkdown

**Events**  None

```mdx
<MarkDownRenderer textMarkdown="**Weekly update** · 8 tasks completed." />
```

### CardHeader

Header with optional title and subtitle · [Run example](http://127.0.0.1:5173/#playground/CardHeader)

Display mode accepts literal props only.

**Props**  `title?:string`, `subtitle?:string`

**Children**  content

**Events**  None

```mdx
<Card gap="m"><CardHeader title="Project progress" subtitle="This week"/><TextContent text="8 tasks completed" size="large-heavy"/></Card>
```

### CodeBlock

Syntax-highlighted code block · [Run example](http://127.0.0.1:5173/#playground/CodeBlock)

Display mode accepts literal props only.

**Props**  `language:string`, `codeString:string`

**Children**  None

**Events**  None

```mdx
<CodeBlock language="ts" codeString="const total = 24"/>
```

### Separator

Visual divider between content sections · [Run example](http://127.0.0.1:5173/#playground/Separator)

Display mode accepts literal props only.

**Props**  `orientation?:horizontal|vertical`, `decorative?:boolean`

**Children**  None

**Events**  None

```mdx
<Card><Heading text="Afternoon"/><Separator/><TextContent text="Team review"/></Card>
```

### Label

Text label · [Run example](http://127.0.0.1:5173/#playground/Label)

Display mode accepts literal props only.

**Props**  `text:string`

**Children**  text → text

**Events**  None

```mdx
<Label text="Delivery method"/>
```

### Heading

Standalone heading · [Run example](http://127.0.0.1:5173/#playground/Heading)

Display mode accepts literal props only.

**Props**  `text:string`, `level?:h1|h2|h3|h4`

**Children**  text → text

**Events**  None

```mdx
<Heading text="Monthly goal" level="h2"/>
```

### Blockquote

Quoted text with an optional citation · [Run example](http://127.0.0.1:5173/#playground/Blockquote)

Display mode accepts literal props only.

**Props**  `text:string`, `cite?:string`

**Children**  text → text

**Events**  None

```mdx
<Blockquote text="Our goal today is to finish the prototype." cite="Team notes"/>
```

### InlineCode

Inline code span · [Run example](http://127.0.0.1:5173/#playground/InlineCode)

Display mode accepts literal props only.

**Props**  `code:string`

**Children**  text → code

**Events**  None

```mdx
<InlineCode code="npm run dev"/>
```

## Feedback and status

### Callout

Callout banner. Optional visible is a reactive $boolean — auto-dismisses after 3s by setting $visible to false. · [Run example](http://127.0.0.1:5173/#playground/Callout)

Display mode accepts literal props only.

**Props**  `variant:info|warning|error|success|neutral`, `title:string`, `description:string`

**Children**  None

**Events**  None

```mdx
<Callout variant="success" title="Saved" description="Changes saved to your draft."/>
```

### TextCallout

Text callout with variant, title, and description · [Run example](http://127.0.0.1:5173/#playground/TextCallout)

Display mode accepts literal props only.

**Props**  `variant?:neutral|info|warning|success|danger`, `title?:string`, `description?:string`

**Children**  None

**Events**  None

```mdx
<TextCallout variant="info" title="Tip" description="Select the title to expand this section."/>
```

### TagBlock

tags is an array of strings · [Run example](http://127.0.0.1:5173/#playground/TagBlock)

Display mode accepts literal props only.

**Props**  `tags:string[]`

**Children**  None

**Events**  None

```mdx
<TagBlock tags={["Available","Delivery available"]}/>
```

### Tag

Styled tag/badge with optional icon and variant · [Run example](http://127.0.0.1:5173/#playground/Tag)

Display mode accepts literal props only.

**Props**  `text:string`, `icon?:string`, `size?:sm|md|lg`, `variant?:neutral|info|success|warning|danger`

**Children**  text → text

**Events**  None

```mdx
<Tag text="Live" variant="success"/>
```

### Alert

Alert banner with icon, title, and description · [Run example](http://127.0.0.1:5173/#playground/Alert)

Display mode accepts literal props only.

**Props**  `title:string`, `description:string`, `variant?:default|destructive|info|success|warning`

**Children**  None

**Events**  None

```mdx
<Alert variant="warning" title="Check your details" description="Some fields are missing."/>
```

### Badge

Small status or category badge · [Run example](http://127.0.0.1:5173/#playground/Badge)

Display mode accepts literal props only.

**Props**  `text:string`, `variant?:default|secondary|destructive|outline|ghost|link`

**Children**  text → text

**Events**  None

```mdx
<Badge text="Processing" variant="secondary"/>
```

### Progress

Progress bar with an optional label · [Run example](http://127.0.0.1:5173/#playground/Progress)

Display mode accepts literal props only.

**Props**  `value:number[0..100]`, `label?:string`

**Children**  None

**Events**  None

```mdx
<Progress label="Progress" value={72}/>
```

## Images and avatars

### Image

Image with alt text and optional URL · [Run example](http://127.0.0.1:5173/#playground/Image)

Display mode accepts literal props only.

**Props**  `alt:string`, `src?:string`

**Children**  None

**Events**  None

```mdx
<Image alt="Mountain view" src="/ridge.webp"/>
```

### ImageBlock

Image block with loading state · [Run example](http://127.0.0.1:5173/#playground/ImageBlock)

Display mode accepts literal props only.

**Props**  `src:string`, `alt?:string`

**Children**  None

**Events**  None

```mdx
<ImageBlock src="/sky.webp" alt="night sky"/>
```

### ImageGallery

Gallery grid of images with modal preview · [Run example](http://127.0.0.1:5173/#playground/ImageGallery)

Display mode accepts literal props only.

**Props**  `images:{src:string,alt:string}[]`

**Children**  None

**Events**  None

```mdx
<ImageGallery images={[{"src":"/ridge.webp","alt":"Mountain view"},{"src":"/sky.webp","alt":"night sky"}]}/>
```

### Avatar

Avatar image with a text fallback · [Run example](http://127.0.0.1:5173/#playground/Avatar)

Display mode accepts literal props only.

**Props**  `src?:string`, `alt?:string`, `fallback:string`

**Children**  None

**Events**  None

```mdx
<Avatar fallback="AL" alt="Alex Lee"/>
```

## Data visualization

### HorizontalBarChart

Horizontal bars; prefer when category labels are long or for ranked lists Nested children: series (list) · [Run example](http://127.0.0.1:5173/#playground/HorizontalBarChart)

Display mode accepts literal props only.

**Props**  `labels:string[]`, `variant?:grouped|stacked`, `xLabel?:string`, `yLabel?:string`

**Children**  series=Series* (data)

**Shorthand**  `labels + series={{"Sales":[2,3]}}`

**Events**  None

```mdx
<HorizontalBarChart labels={["Jan","Feb","Mar","Apr","May"]}><Series category="Orders" values={[20,35,29,48,40]}/><Series category="Deliveries" values={[10,21,15,31,38]}/></HorizontalBarChart>
```

### Series

One data series · [Run example](http://127.0.0.1:5173/#playground/Series)

Display mode accepts literal props only.

**Props**  `category:string`, `values:number[]`

**Children**  None

**Events**  None

```mdx
<LineChart labels={["Jan","Feb","Mar","Apr","May"]}><Series category="Orders" values={[20,35,29,48,40]}/><Series category="Deliveries" values={[10,21,15,31,38]}/></LineChart>
```

### RadarChart

Spider/web chart; use for comparing multiple variables across one or more entities Nested children: series (list) · [Run example](http://127.0.0.1:5173/#playground/RadarChart)

Display mode accepts literal props only.

**Props**  `labels:string[]`

**Children**  series=Series* (data)

**Shorthand**  `labels + series={{"Sales":[2,3]}}`

**Events**  None

```mdx
<RadarChart labels={["Jan","Feb","Mar","Apr","May"]}><Series category="Orders" values={[20,35,29,48,40]}/><Series category="Deliveries" values={[10,21,15,31,38]}/></RadarChart>
```

### PieChart

Circular slices; use plucked arrays: PieChart(data.categories, data.values) · [Run example](http://127.0.0.1:5173/#playground/PieChart)

Display mode accepts literal props only.

**Props**  `labels:string[]`, `values:number[]`, `variant?:pie|donut`, `appearance?:circular|semiCircular`

**Children**  slices=Slice* (data)

**Events**  None

```mdx
<PieChart labels={["Direct","Partners","Other"]} values={[50,30,20]}/>
```

### RadialChart

Radial bars; use plucked arrays: RadialChart(data.categories, data.values) · [Run example](http://127.0.0.1:5173/#playground/RadialChart)

Display mode accepts literal props only.

**Props**  `labels:string[]`, `values:number[]`

**Children**  None

**Events**  None

```mdx
<RadialChart labels={["Direct","Partners","Other"]} values={[50,30,20]}/>
```

### SingleStackedBarChart

Single horizontal stacked bar; use plucked arrays: SingleStackedBarChart(data.categories, data.values) · [Run example](http://127.0.0.1:5173/#playground/SingleStackedBarChart)

Display mode accepts literal props only.

**Props**  `labels:string[]`, `values:number[]`

**Children**  None

**Events**  None

```mdx
<SingleStackedBarChart labels={["Direct","Partners","Other"]} values={[50,30,20]}/>
```

### ScatterChart

X/Y scatter plot; use for correlations, distributions, and clustering Nested children: datasets (list) · [Run example](http://127.0.0.1:5173/#playground/ScatterChart)

Display mode accepts literal props only.

**Props**  `xLabel?:string`, `yLabel?:string`

**Children**  datasets=ScatterSeries* (data)

**Events**  None

```mdx
<ScatterChart xLabel="Hours" yLabel="Units"><ScatterSeries name="Sample"><Point x={1} y={3}/><Point x={2} y={6}/><Point x={3} y={5}/></ScatterSeries></ScatterChart>
```

### ScatterSeries

Named dataset Nested children: points (list) · [Run example](http://127.0.0.1:5173/#playground/ScatterSeries)

Display mode accepts literal props only.

**Props**  `name:string`

**Children**  points=Point* (data)

**Events**  None

```mdx
<ScatterChart xLabel="Hours" yLabel="Units"><ScatterSeries name="Sample"><Point x={1} y={3}/><Point x={2} y={6}/><Point x={3} y={5}/></ScatterSeries></ScatterChart>
```

### Point

Data point with numeric coordinates · [Run example](http://127.0.0.1:5173/#playground/Point)

Display mode accepts literal props only.

**Props**  `x:number`, `y:number`, `z?:number`

**Children**  None

**Events**  None

```mdx
<ScatterChart xLabel="Hours" yLabel="Units"><ScatterSeries name="Sample"><Point x={1} y={3}/><Point x={2} y={6}/><Point x={3} y={5}/></ScatterSeries></ScatterChart>
```

### AreaChart

Filled area under lines; use for cumulative totals or volume trends over time Nested children: series (list) · [Run example](http://127.0.0.1:5173/#playground/AreaChart)

Display mode accepts literal props only.

**Props**  `labels:string[]`, `variant?:linear|natural|step`, `xLabel?:string`, `yLabel?:string`

**Children**  series=Series* (data)

**Shorthand**  `labels + series={{"Sales":[2,3]}}`

**Events**  None

```mdx
<AreaChart labels={["Jan","Feb","Mar","Apr","May"]}><Series category="Orders" values={[20,35,29,48,40]}/><Series category="Deliveries" values={[10,21,15,31,38]}/></AreaChart>
```

### BarChart

Vertical bars; use for comparing values across categories with one or more series Nested children: series (list) · [Run example](http://127.0.0.1:5173/#playground/BarChart)

Display mode accepts literal props only.

**Props**  `labels:string[]`, `variant?:grouped|stacked`, `xLabel?:string`, `yLabel?:string`

**Children**  series=Series* (data)

**Shorthand**  `labels + series={{"Sales":[2,3]}}`

**Events**  None

```mdx
<BarChart labels={["Jan","Feb","Mar","Apr","May"]}><Series category="Orders" values={[20,35,29,48,40]}/><Series category="Deliveries" values={[10,21,15,31,38]}/></BarChart>
```

### LineChart

Lines over categories; use for trends and continuous data over time Nested children: series (list) · [Run example](http://127.0.0.1:5173/#playground/LineChart)

Display mode accepts literal props only.

**Props**  `labels:string[]`, `variant?:linear|natural|step`, `xLabel?:string`, `yLabel?:string`

**Children**  series=Series* (data)

**Shorthand**  `labels + series={{"Sales":[2,3]}}`

**Events**  None

```mdx
<LineChart labels={["Jan","Feb","Mar","Apr","May"]}><Series category="Orders" values={[20,35,29,48,40]}/><Series category="Deliveries" values={[10,21,15,31,38]}/></LineChart>
```

### Table

Data table — column-oriented. Each Col holds its own data array. Nested children: columns (list) · [Run example](http://127.0.0.1:5173/#playground/Table)

Display mode accepts literal props only.

**Props**  None

**Children**  columns=Col* (data)

**Shorthand**  `columns={["Name","Qty"]} rows={[["Tea",2]]}`

**Events**  None

```mdx
<Table><Col label="Product" data={["Black tea","Green tea"]}/><Col label="Units sold" type="number" data={[128,75]}/><Col label="Action" type="action" data={["View","View"]}/></Table>
```

### Col

Column definition — holds label + data array · [Run example](http://127.0.0.1:5173/#playground/Col)

Display mode accepts literal props only.

**Props**  `label:string`, `data:(string|number)[]`, `type?:string|number|action`

**Children**  None

**Events**  `onClick:void`

```mdx
<Table><Col label="Product" data={["Black tea","Green tea"]}/><Col label="Units sold" type="number" data={[128,75]}/><Col label="Action" type="action" data={["View","View"]}/></Table>
```

### Slice

One slice with label and numeric value · [Run example](http://127.0.0.1:5173/#playground/Slice)

Display mode accepts literal props only.

**Props**  `category:string`, `value:number`

**Children**  None

**Events**  None

```mdx
<Slice category="Direct traffic" value={32}/>
```

## Forms and options

### Form

Form container with fields and explicit action buttons Nested children: buttons (one), fields (list) · [Run example](http://127.0.0.1:5173/#playground/Form)

Display mode accepts literal props only.

**Props**  `name:string`

**Children**  fields=FormControl|Input|TextArea|Select|DatePicker|Slider|CheckBoxGroup|RadioGroup|SwitchGroup|CalendarBlock*, buttons=Buttons|Button*, content=Card|Heading|CardHeader|TextContent|Label|Separator|Alert|Callout*

**Shorthand**  `submit="Save" and direct inputs with label="..."`

**Events**  `onSubmit:object`

```mdx
<Form name="signup"><FormControl label="Email" hint="We will send a confirmation email"><Input type="email" name="email" placeholder="name@example.com"/></FormControl><Buttons><Button label="Subscribe" action={["subscribe"]}/></Buttons></Form>
```

### Buttons

Group of Button components. direction: "row" (default) | "column". Nested children: buttons (list) · [Run example](http://127.0.0.1:5173/#playground/Buttons)

Display mode accepts literal props only.

**Props**  `direction?:row|column`

**Children**  items=Button|DialogBlock|AlertDialogBlock|DrawerBlock*

**Shorthand**  `items={["A","B"]} or [label,variant] pairs`

**Events**  None

```mdx
<Form name="signup"><FormControl label="Email" hint="We will send a confirmation email"><Input type="email" name="email" placeholder="name@example.com"/></FormControl><Buttons><Button label="Subscribe" action={["subscribe"]}/></Buttons></Form>
```

### Button

Clickable button · [Run example](http://127.0.0.1:5173/#playground/Button)

Display mode accepts literal props only.

**Props**  `label:string`, `action?:string[]`, `variant?:primary|secondary|tertiary`, `type?:normal|destructive`, `size?:extra-small|small|medium|large`

**Children**  text → label

**Events**  `onClick:void`

```mdx
<Form name="signup"><FormControl label="Email" hint="We will send a confirmation email"><Input type="email" name="email" placeholder="name@example.com"/></FormControl><Buttons><Button label="Subscribe" action={["subscribe"]}/></Buttons></Form>
```

### FormControl

Field with label, input component, and optional hint text Nested children: input (one) · [Run example](http://127.0.0.1:5173/#playground/FormControl)

Display mode accepts literal props only.

**Props**  `label:string`, `hint?:string`

**Children**  input=Input|TextArea|Select|DatePicker|Slider|CheckBoxGroup|RadioGroup|SwitchGroup|CalendarBlock

**Events**  None

```mdx
<Form name="signup"><FormControl label="Email" hint="We will send a confirmation email"><Input type="email" name="email" placeholder="name@example.com"/></FormControl><Buttons><Button label="Subscribe" action={["subscribe"]}/></Buttons></Form>
```

### Input

Input · [Run example](http://127.0.0.1:5173/#playground/Input)

Display mode accepts literal props only.

**Props**  `name:string`, `placeholder?:string`, `type?:text|email|password|number|url`, `rules?:"required"[]`, `value?:string`

**Children**  None

**Events**  `onChange:string|number|boolean|null|Array<unknown>|object`

```mdx
<Form name="signup"><FormControl label="Email" hint="We will send a confirmation email"><Input type="email" name="email" placeholder="name@example.com"/></FormControl><Buttons><Button label="Subscribe" action={["subscribe"]}/></Buttons></Form>
```

### TextArea

TextArea · [Run example](http://127.0.0.1:5173/#playground/TextArea)

Display mode accepts literal props only.

**Props**  `name:string`, `placeholder?:string`, `rows?:integer[1..25]`, `rules?:"required"[]`, `value?:string`

**Children**  None

**Events**  `onChange:string|number|boolean|null|Array<unknown>|object`

```mdx
<TextArea name="notes" rows={3} placeholder="Add a note"/>
```

### Select

Select Nested children: items (list) · [Run example](http://127.0.0.1:5173/#playground/Select)

Display mode accepts literal props only.

**Props**  `name:string`, `placeholder?:string`, `rules?:"required"[]`, `value?:string`, `size?:small|medium|large`

**Children**  items=SelectItem* (data)

**Shorthand**  `options={["A","B"]} or [label,value] pairs`

**Events**  `onChange:string|number|boolean|null|Array<unknown>|object`

```mdx
<Select name="period" placeholder="Select a period"><SelectItem label="This week" value="week"/><SelectItem label="This month" value="month"/></Select>
```

### SelectItem

Option for Select · [Run example](http://127.0.0.1:5173/#playground/SelectItem)

Display mode accepts literal props only.

**Props**  `value:string`, `label:string`

**Children**  None

**Events**  None

```mdx
<Select name="period" placeholder="Select a period"><SelectItem label="This week" value="week"/><SelectItem label="This month" value="month"/></Select>
```

### DatePicker

DatePicker · [Run example](http://127.0.0.1:5173/#playground/DatePicker)

Display mode accepts literal props only.

**Props**  `name:string`, `mode?:single|range`, `rules?:string[]`, `value?:"YYYY-MM-DD"[]`

**Children**  None

**Events**  `onChange:string|number|boolean|null|Array<unknown>|object`

```mdx
<DatePicker name="arrival" mode="range"/>
```

### Slider

Numeric slider input; supports continuous and discrete (stepped) variants · [Run example](http://127.0.0.1:5173/#playground/Slider)

Display mode accepts literal props only.

**Props**  `name:string`, `variant:continuous|discrete`, `min:number`, `max:number`, `step?:number`, `defaultValue?:number[]`, `label?:string`, `rules?:string[]`, `value?:number[]`

**Children**  None

**Events**  `onChange:string|number|boolean|null|Array<unknown>|object`

```mdx
<Slider name="amount" label="Quantity" variant="discrete" min={1} max={100} value={[42]}/>
```

### CheckBoxGroup

CheckBoxGroup Nested children: items (list) · [Run example](http://127.0.0.1:5173/#playground/CheckBoxGroup)

Display mode accepts literal props only.

**Props**  `name:string`, `rules?:string[]`, `value?:string[]`

**Children**  items=CheckBoxItem*

**Events**  `onChange:string|number|boolean|null|Array<unknown>|object`

```mdx
<CheckBoxGroup name="notifications"><CheckBoxItem name="mail" label="Email" description="Weekly"/><CheckBoxItem name="app" label="In-app notifications" description="Real time"/></CheckBoxGroup>
```

### CheckBoxItem

CheckBoxItem · [Run example](http://127.0.0.1:5173/#playground/CheckBoxItem)

Display mode accepts literal props only.

**Props**  `label:string`, `description:string`, `name:string`, `defaultChecked?:boolean`

**Children**  None

**Events**  None

```mdx
<CheckBoxGroup name="notifications"><CheckBoxItem name="mail" label="Email" description="Weekly"/><CheckBoxItem name="app" label="In-app notifications" description="Real time"/></CheckBoxGroup>
```

### RadioGroup

RadioGroup Nested children: items (list) · [Run example](http://127.0.0.1:5173/#playground/RadioGroup)

Display mode accepts literal props only.

**Props**  `name:string`, `defaultValue?:string`, `rules?:string[]`, `value?:string`

**Children**  items=RadioItem*

**Events**  `onChange:string|number|boolean|null|Array<unknown>|object`

```mdx
<RadioGroup name="delivery" defaultValue="today"><RadioItem label="Today" description="Same-day delivery" value="today"/><RadioItem label="Tomorrow" description="Next-day delivery" value="tomorrow"/></RadioGroup>
```

### RadioItem

RadioItem · [Run example](http://127.0.0.1:5173/#playground/RadioItem)

Display mode accepts literal props only.

**Props**  `label:string`, `description:string`, `value:string`

**Children**  None

**Events**  None

```mdx
<RadioGroup name="delivery" defaultValue="today"><RadioItem label="Today" description="Same-day delivery" value="today"/><RadioItem label="Tomorrow" description="Next-day delivery" value="tomorrow"/></RadioGroup>
```

### SwitchGroup

Group of switch toggles Nested children: items (list) · [Run example](http://127.0.0.1:5173/#playground/SwitchGroup)

Display mode accepts literal props only.

**Props**  `name:string`, `variant?:clear|card|sunk`, `value?:string[]`

**Children**  items=SwitchItem|Label*

**Events**  `onChange:string|number|boolean|null|Array<unknown>|object`

```mdx
<SwitchGroup name="preferences"><SwitchItem label="Receive messages" name="messages" defaultChecked/></SwitchGroup>
```

### SwitchItem

Individual switch toggle · [Run example](http://127.0.0.1:5173/#playground/SwitchItem)

Display mode accepts literal props only.

**Props**  `label?:string`, `description?:string`, `name:string`, `defaultChecked?:boolean`

**Children**  None

**Events**  None

```mdx
<SwitchGroup name="preferences"><SwitchItem label="Receive messages" name="messages" defaultChecked/></SwitchGroup>
```

### CalendarBlock

Inline calendar · [Run example](http://127.0.0.1:5173/#playground/CalendarBlock)

Display mode accepts literal props only.

**Props**  `mode?:single|multiple|range`, `defaultMonth?:"YYYY-MM-DD"`, `numberOfMonths?:integer[1..3]`, `captionLayout?:label|dropdown`

**Children**  None

**Events**  `onChange:string|number|boolean|null|Array<unknown>|object`

```mdx
<CalendarBlock mode="single"/>
```

## Navigation and lists

### Steps

Step-by-step guide Nested children: items (list) · [Run example](http://127.0.0.1:5173/#playground/Steps)

Display mode accepts literal props only.

**Props**  None

**Children**  items=StepsItem*

**Shorthand**  `items={[["title","details"]]}`

**Events**  None

```mdx
<Steps><StepsItem title="Confirm order" details="Check your shipping address"/><StepsItem title="Ship" details="Expected tomorrow"/></Steps>
```

### StepsItem

title and details text for one step · [Run example](http://127.0.0.1:5173/#playground/StepsItem)

Display mode accepts literal props only.

**Props**  `title:string`, `details:string`

**Children**  None

**Events**  None

```mdx
<Steps><StepsItem title="Confirm order" details="Check your shipping address"/><StepsItem title="Ship" details="Expected tomorrow"/></Steps>
```

### Tabs

Tabbed container Nested children: items (list) · [Run example](http://127.0.0.1:5173/#playground/Tabs)

Display mode accepts literal props only.

**Props**  None

**Children**  items=TabItem*

**Events**  `onChange:string|number|boolean|null|Array<unknown>|object`

```mdx
<Tabs><TabItem value="overview" trigger="Overview"><TextContent text="12 completed"/></TabItem><TabItem trigger="Details" value="details"><TextContent text="3 remaining"/></TabItem></Tabs>
```

### TabItem

value is unique id, trigger is tab label, content is array of components Nested children: content (list) · [Run example](http://127.0.0.1:5173/#playground/TabItem)

Display mode accepts literal props only.

**Props**  `value:string`, `trigger:string`

**Children**  content

**Events**  None

```mdx
<Tabs><TabItem value="overview" trigger="Overview"><TextContent text="12 completed"/></TabItem><TabItem trigger="Details" value="details"><TextContent text="3 remaining"/></TabItem></Tabs>
```

### Carousel

Horizontal scrollable carousel Nested children: children (list) · [Run example](http://127.0.0.1:5173/#playground/Carousel)

Display mode accepts literal props only.

**Props**  `variant?:card|sunk`

**Children**  content

**Events**  `onChange:string|number|boolean|null|Array<unknown>|object`

```mdx
<Carousel><Card><Heading text="Plan A"/></Card><Card><Heading text="Plan B"/></Card></Carousel>
```

### Accordion

Collapsible sections Nested children: items (list) · [Run example](http://127.0.0.1:5173/#playground/Accordion)

Display mode accepts literal props only.

**Props**  None

**Children**  items=AccordionItem*

**Events**  `onChange:string|number|boolean|null|Array<unknown>|object`

```mdx
<Accordion><AccordionItem value="methods" trigger="How does shipping work?"><TextContent text="Orders ship the next day."/></AccordionItem></Accordion>
```

### AccordionItem

value is unique id, trigger is section title Nested children: content (list) · [Run example](http://127.0.0.1:5173/#playground/AccordionItem)

Display mode accepts literal props only.

**Props**  `value:string`, `trigger:string`

**Children**  content

**Events**  None

```mdx
<Accordion><AccordionItem value="methods" trigger="How does shipping work?"><TextContent text="Orders ship the next day."/></AccordionItem></Accordion>
```

### FollowUpBlock

List of clickable follow-up suggestions placed at the end of a response Nested children: items (list) · [Run example](http://127.0.0.1:5173/#playground/FollowUpBlock)

Display mode accepts literal props only.

**Props**  None

**Children**  items=FollowUpItem*

**Shorthand**  `items={["A","B"]}`

**Events**  None

```mdx
<FollowUpBlock><FollowUpItem text="Analyze by month"/><FollowUpItem text="View details"/></FollowUpBlock>
```

### FollowUpItem

Clickable follow-up suggestion; when clicked, sends text as user message · [Run example](http://127.0.0.1:5173/#playground/FollowUpItem)

Display mode accepts literal props only.

**Props**  `text:string`

**Children**  text → text

**Events**  `onClick:void`

```mdx
<FollowUpBlock><FollowUpItem text="Analyze by month"/><FollowUpItem text="View details"/></FollowUpBlock>
```

### ListBlock

A list of items with number or image indicators Nested children: items (list) · [Run example](http://127.0.0.1:5173/#playground/ListBlock)

Display mode accepts literal props only.

**Props**  `variant?:number|image`

**Children**  items=ListItem|Badge|Card*

**Shorthand**  `items={["A","B"]} or [title,subtitle] pairs`

**Events**  None

```mdx
<ListBlock variant="number"><ListItem title="Check stock" subtitle="32 units left" actionLabel="View"/><ListItem title="Confirm restock" subtitle="Next Monday"/></ListBlock>
```

### ListItem

List row with a title, optional subtitle and image · [Run example](http://127.0.0.1:5173/#playground/ListItem)

Display mode accepts literal props only.

**Props**  `title:string`, `subtitle?:string`, `image?:[string,string]`, `actionLabel?:string`

**Children**  text → title

**Events**  `onClick:void`

```mdx
<ListBlock variant="number"><ListItem title="Check stock" subtitle="32 units left" actionLabel="View"/><ListItem title="Confirm restock" subtitle="Next Monday"/></ListBlock>
```

### SectionBlock

Collapsible accordion sections; use SectionItem for each section Nested children: sections (list) · [Run example](http://127.0.0.1:5173/#playground/SectionBlock)

Display mode accepts literal props only.

**Props**  `isFoldable?:boolean`

**Children**  content

**Events**  `onChange:string|number|boolean|null|Array<unknown>|object`

```mdx
<SectionBlock isFoldable><SectionItem value="methods" trigger="How does shipping work?"><TextContent text="Orders ship the next day."/></SectionItem></SectionBlock>
```

### SectionItem

Section with a label and collapsible content, used inside SectionBlock Nested children: content (list) · [Run example](http://127.0.0.1:5173/#playground/SectionItem)

Display mode accepts literal props only.

**Props**  `value:string`, `trigger:string`

**Children**  content

**Events**  None

```mdx
<SectionBlock isFoldable><SectionItem value="methods" trigger="How does shipping work?"><TextContent text="Orders ship the next day."/></SectionItem></SectionBlock>
```

### PaginationBlock

Page navigation for long result sets · [Run example](http://127.0.0.1:5173/#playground/PaginationBlock)

Display mode accepts literal props only.

**Props**  `currentPage:positive integer`, `totalPages:positive integer`

**Children**  None

**Events**  `onChange:string|number|boolean|null|Array<unknown>|object`

```mdx
<PaginationBlock currentPage={2} totalPages={8}/>
```

## Dialogs and drawers

### DialogBlock

Button that opens a modal dialog with content Nested children: content? (list) · [Run example](http://127.0.0.1:5173/#playground/DialogBlock)

Display mode accepts literal props only.

**Props**  `triggerLabel:string`, `title:string`, `description?:string`, `triggerVariant?:default|destructive|outline|secondary|ghost|link`

**Children**  content

**Events**  None

```mdx
<DialogBlock triggerLabel="View details" title="Task progress" description="8 tasks completed"><Progress label="Progress" value={80}/></DialogBlock>
```

### DrawerBlock

Button that opens a slide-out drawer with content Nested children: content? (list) · [Run example](http://127.0.0.1:5173/#playground/DrawerBlock)

Display mode accepts literal props only.

**Props**  `triggerLabel:string`, `title:string`, `description?:string`

**Children**  content

**Events**  None

```mdx
<DrawerBlock triggerLabel="View details" title="Task progress" description="8 tasks completed"><Progress label="Progress" value={80}/></DrawerBlock>
```

### AlertDialogBlock

Button that opens a confirm/cancel dialog · [Run example](http://127.0.0.1:5173/#playground/AlertDialogBlock)

Display mode accepts literal props only.

**Props**  `triggerLabel:string`, `title:string`, `description:string`, `confirmLabel?:string`, `cancelLabel?:string`, `triggerVariant?:default|destructive|outline|secondary|ghost|link`

**Children**  None

**Events**  `onClick:void`

```mdx
<AlertDialogBlock triggerLabel="View details" title="Task progress" description="8 tasks completed"></AlertDialogBlock>
```

## Layout

### card

Group one task in a bordered card · [Run example](http://127.0.0.1:5173/#playground/card)

Display mode accepts literal props only.

**Props**  Shared props plus `gap?:string|number`, `pad?:string|number`, `padding?:string|number`, `radius?:string|number`, `justify?:string`, `clip?:boolean`, `border?:boolean`, `wrap?:string`, `dir?:string`, `columns?:integer[1..8]`, `direction?:string`, `value?:string|number|boolean`, `marker?:string`

**Children**  content

**Events**  None

```mdx
<card title="Weekly goal"><text>Complete three workouts</text><progress value={2} max={3}/></card>
```

### row

Arrange content horizontally · [Run example](http://127.0.0.1:5173/#playground/row)

Display mode accepts literal props only.

**Props**  Shared props plus `gap?:string|number`, `pad?:string|number`, `padding?:string|number`, `radius?:string|number`, `justify?:string`, `clip?:boolean`, `border?:boolean`, `wrap?:string`, `dir?:string`, `columns?:integer[1..8]`, `direction?:string`, `value?:string|number|boolean`, `marker?:string`

**Children**  content

**Events**  None

```mdx
<row justify="between"><text>Delivery</text><badge color="success">Delivered</badge></row>
```

### box

Nestable flex container · [Run example](http://127.0.0.1:5173/#playground/box)

Display mode accepts literal props only.

**Props**  Shared props plus `gap?:string|number`, `pad?:string|number`, `padding?:string|number`, `radius?:string|number`, `justify?:string`, `clip?:boolean`, `border?:boolean`, `wrap?:string`, `dir?:string`, `columns?:integer[1..8]`, `direction?:string`, `value?:string|number|boolean`, `marker?:string`

**Children**  content

**Events**  None

```mdx
<box border radius="lg" padding={4}><title>Travel plans</title><caption>Hangzhou · Two days and one night</caption></box>
```

### stack

Stack elements vertically · [Run example](http://127.0.0.1:5173/#playground/stack)

Display mode accepts literal props only.

**Props**  Shared props plus `gap?:string|number`, `pad?:string|number`, `padding?:string|number`, `radius?:string|number`, `justify?:string`, `clip?:boolean`, `border?:boolean`, `wrap?:string`, `dir?:string`, `columns?:integer[1..8]`, `direction?:string`, `value?:string|number|boolean`, `marker?:string`

**Children**  content

**Events**  None

```mdx
<stack gap={3}><text>First stop · Lake</text><text>Second stop · Tea garden</text></stack>
```

### grid

Divide space into equal columns · [Run example](http://127.0.0.1:5173/#playground/grid)

Display mode accepts literal props only.

**Props**  Shared props plus `gap?:string|number`, `pad?:string|number`, `padding?:string|number`, `radius?:string|number`, `justify?:string`, `clip?:boolean`, `border?:boolean`, `wrap?:string`, `dir?:string`, `columns?:integer[1..8]`, `direction?:string`, `value?:string|number|boolean`, `marker?:string`

**Children**  content

**Events**  None

```mdx
<grid columns={2}><stat label="This week" value={12}/><stat label="Last week" value={9}/></grid>
```

### grid-item

Wrap a single grid cell · [Run example](http://127.0.0.1:5173/#playground/grid-item)

Display mode accepts literal props only.

**Props**  Shared props plus `gap?:string|number`, `pad?:string|number`, `padding?:string|number`, `radius?:string|number`, `justify?:string`, `clip?:boolean`, `border?:boolean`, `wrap?:string`, `dir?:string`, `columns?:integer[1..8]`, `direction?:string`, `value?:string|number|boolean`, `marker?:string`

**Children**  content

**Events**  None

```mdx
<grid columns={2}><grid-item><badge>Morning</badge></grid-item><grid-item><badge>Afternoon</badge></grid-item></grid>
```

### divider

Separate adjacent content · [Run example](http://127.0.0.1:5173/#playground/divider)

Display mode accepts literal props only.

**Props**  Shared props

**Children**  None

**Events**  None

```mdx
<box><text>Subtotal $60</text><divider/><bold>Total $60</bold></box>
```

### list

Ordered list · [Run example](http://127.0.0.1:5173/#playground/list)

Display mode accepts literal props only.

**Props**  Shared props

**Children**  items=list-item*

**Events**  None

```mdx
<list><list-item>Check the build</list-item><list-item>Publish a release</list-item></list>
```

### list-item

Item inside a list · [Run example](http://127.0.0.1:5173/#playground/list-item)

Display mode accepts literal props only.

**Props**  Shared props

**Children**  content

**Events**  None

```mdx
<list><list-item>Check the build</list-item><list-item>Publish a release</list-item></list>
```

### table

Horizontally scrollable table · [Run example](http://127.0.0.1:5173/#playground/table)

Display mode accepts literal props only.

**Props**  Shared props

**Children**  items=table-row*

**Events**  None

```mdx
<table>
  <table-row><table-cell>City</table-cell><table-cell align="end">Temperature</table-cell></table-row>
  <table-row><table-cell>Shanghai</table-cell><table-cell align="end">22°C</table-cell></table-row>
</table>
```

### table-row

Row inside a table · [Run example](http://127.0.0.1:5173/#playground/table-row)

Display mode accepts literal props only.

**Props**  Shared props

**Children**  items=table-cell*

**Events**  None

```mdx
<table>
  <table-row><table-cell>City</table-cell><table-cell align="end">Temperature</table-cell></table-row>
  <table-row><table-cell>Shanghai</table-cell><table-cell align="end">22°C</table-cell></table-row>
</table>
```

### table-cell

Cell inside a row · [Run example](http://127.0.0.1:5173/#playground/table-cell)

Display mode accepts literal props only.

**Props**  Shared props

**Children**  content

**Events**  None

```mdx
<table>
  <table-row><table-cell>City</table-cell><table-cell align="end">Temperature</table-cell></table-row>
  <table-row><table-cell>Shanghai</table-cell><table-cell align="end">22°C</table-cell></table-row>
</table>
```

## Text

### title

Card or section title · [Run example](http://127.0.0.1:5173/#playground/title)

Display mode accepts literal props only.

**Props**  Shared props plus `value?:string|number|boolean`, `active?:boolean`, `name?:string`

**Children**  content

**Events**  None

```mdx
<title size="xl">Itinerary</title>
```

### heading

Section heading · [Run example](http://127.0.0.1:5173/#playground/heading)

Display mode accepts literal props only.

**Props**  Shared props plus `value?:string|number|boolean`, `active?:boolean`, `name?:string`

**Children**  content

**Events**  None

```mdx
<heading>Preparation</heading>
```

### text

Body text with expressions and inline elements · [Run example](http://127.0.0.1:5173/#playground/text)

Display mode accepts literal props only.

**Props**  Shared props plus `value?:string|number|boolean`, `active?:boolean`, `name?:string`

**Children**  content

**Events**  None

```mdx
<text>Arriving in <bold>20 minutes</bold>.</text>
```

### caption

Secondary text · [Run example](http://127.0.0.1:5173/#playground/caption)

Display mode accepts literal props only.

**Props**  Shared props plus `value?:string|number|boolean`, `active?:boolean`, `name?:string`

**Children**  content

**Events**  None

```mdx
<caption>Data as of last Friday</caption>
```

### label

Control label · [Run example](http://127.0.0.1:5173/#playground/label)

Display mode accepts literal props only.

**Props**  Shared props plus `value?:string|number|boolean`, `active?:boolean`, `name?:string`

**Children**  content

**Events**  None

```mdx
<box><label>Nickname</label><input placeholder="Enter your nickname" bind="name"/></box>
```

### badge

Compact status label · [Run example](http://127.0.0.1:5173/#playground/badge)

Display mode accepts literal props only.

**Props**  Shared props plus `value?:string|number|boolean`, `active?:boolean`, `name?:string`

**Children**  content

**Events**  None

```mdx
<row><badge color="success">Done</badge><badge>Pending</badge></row>
```

### metric

Emphasize a value and its unit · [Run example](http://127.0.0.1:5173/#playground/metric)

Display mode accepts literal props only.

**Props**  Shared props plus `value?:string|number|boolean`, `active?:boolean`, `name?:string`

**Children**  content

**Events**  None

```mdx
<metric value={42} unit=" km"/>
```

### bold

Bold inline text · [Run example](http://127.0.0.1:5173/#playground/bold)

Display mode accepts literal props only.

**Props**  Shared props

**Children**  content

**Events**  None

```mdx
<text>Submit by <bold>Friday</bold>.</text>
```

### del

Mark deleted text · [Run example](http://127.0.0.1:5173/#playground/del)

Display mode accepts literal props only.

**Props**  Shared props plus `value?:string|number|boolean`, `active?:boolean`, `name?:string`

**Children**  content

**Events**  None

```mdx
<text>Meeting moved from <del active>Tuesday</del> to <ins active>Thursday</ins>.</text>
```

### ins

Mark inserted text · [Run example](http://127.0.0.1:5173/#playground/ins)

Display mode accepts literal props only.

**Props**  Shared props plus `value?:string|number|boolean`, `active?:boolean`, `name?:string`

**Children**  content

**Events**  None

```mdx
<text>Meeting moved from <del active>Tuesday</del> to <ins active>Thursday</ins>.</text>
```

### icon

Show an icon by name · [Run example](http://127.0.0.1:5173/#playground/icon)

Display mode accepts literal props only.

**Props**  Shared props plus `value?:string|number|boolean`, `active?:boolean`, `name?:string`

**Children**  None

**Events**  None

```mdx
<row><icon name="wallet" size="lg"/><text>Wallet balance</text></row>
```

### notice

Notice · [Run example](http://127.0.0.1:5173/#playground/notice)

Display mode accepts literal props only.

**Props**  Shared props plus `tone?:info|success|warning`

**Children**  content

**Events**  None

```mdx
<notice tone="success">Changes saved.</notice>
```

## Inputs

### button

Run a callback on click · [Run example](http://127.0.0.1:5173/#playground/button)

In Display mode use action with value or params. defineAction validates structured parameters. In Interactive mode use onClick or onPress.

**Props**  Shared props plus `value?:string|number|boolean`, `active?:boolean`, `name?:string`, `params?:unknown`, `action?:string`

**Children**  content

**Events**  `onClick:void`, `onPress:void`

```mdx
{@body const [n,setN]=DIL.useState(0)}
<row><button onClick={()=>setN(n+1)}>Add one</button><text>Clicks: {n}</text></row>
```

### input

Single-line text input · [Run example](http://127.0.0.1:5173/#playground/input)

Interactive mode only.

**Props**  Shared props plus `bind?:string`, `value?:string|number`, `placeholder?:string`

**Children**  None

**Events**  `onChange:string`

**Binding**  `value`, `onChange`

```mdx
{@body const [name,setName]=DIL.useState("")}
<input placeholder="Enter your name" value={name} onChange={setName}/>
<text>Hello, {name||"friend"}!</text>
```

### checkbox

Checkbox with a boolean value · [Run example](http://127.0.0.1:5173/#playground/checkbox)

Interactive mode only.

**Props**  Shared props plus `bind?:string`, `checked?:boolean`, `lineThrough?:boolean`

**Children**  content

**Events**  `onChange:boolean`

**Binding**  `checked`, `onChange`

```mdx
{@body const [ok,setOK]=DIL.useState(false)}
<checkbox checked={ok} onChange={setOK}>Finish today's exercise</checkbox>
<caption>{ok?"Done":"Pending"}</caption>
```

### slider

Drag to select a value in a range · [Run example](http://127.0.0.1:5173/#playground/slider)

Interactive mode only.

**Props**  Shared props plus `bind?:string`, `min?:number`, `max?:number`, `step?:number`, `value?:number`, `ticks?:(string|number)[]`

**Children**  None

**Events**  `onChange:number`

**Binding**  `value`, `onChange`

```mdx
{@body const [v,setV]=DIL.useState(40)}
<card><text>Volume {v}%</text><slider label="Volume" min={0} max={100} step={5} value={v} onChange={setV} ticks={["Mute","50%","Max"]}/></card>
```

### stepper

Adjust a quantity with plus and minus buttons · [Run example](http://127.0.0.1:5173/#playground/stepper)

Interactive mode only.

**Props**  Shared props plus `bind?:string`, `min?:number`, `max?:number`, `step?:number`, `value?:number`, `ticks?:(string|number)[]`

**Children**  None

**Events**  `onChange:number`

**Binding**  `value`, `onChange`

```mdx
{@body const [n,setN]=DIL.useState(3)}
<card title="Scale a recipe">
  <row justify="between">
    <text>Servings</text>
    <stepper label="Servings" min={1} max={12} value={n} onChange={setN}/>
  </row>
  <stat label="Flour" value={n*75} unit=" g"/>
</card>
```

### select

Dropdown that returns a single string · [Run example](http://127.0.0.1:5173/#playground/select)

Interactive mode only.

**Props**  Shared props plus `bind?:string`, `options?:(string|number|{label:string,value:string|number})[]`, `value?:string|number`

**Children**  None

**Events**  `onChange:string`

**Binding**  `value`, `onChange`

```mdx
{@body const [city,setCity]=DIL.useState("Beijing")}
<select options={["Beijing","Shanghai","Hangzhou"]} value={city} onChange={setCity}/>
<text>Destination · {city}</text>
```

### segmented-control

Segmented control that returns a single string · [Run example](http://127.0.0.1:5173/#playground/segmented-control)

Interactive mode only.

**Props**  Shared props plus `bind?:string`, `options?:(string|number|{label:string,value:string|number})[]`, `value?:string|number`

**Children**  None

**Events**  `onChange:string`

**Binding**  `value`, `onChange`

```mdx
{@body const [unit,setUnit]=DIL.useState("km")}
<segmented-control block options={["km","mi"]} value={unit} onChange={setUnit}/>
<text>{unit==="km"?"5 km":"3.11 mi"}</text>
```

### radio-group

Radio group with a shared value · [Run example](http://127.0.0.1:5173/#playground/radio-group)

Interactive mode only.

**Props**  Shared props plus `bind?:string`, `gap?:string|number`, `pad?:string|number`, `padding?:string|number`, `radius?:string|number`, `justify?:string`, `clip?:boolean`, `border?:boolean`, `wrap?:string`, `dir?:string`, `columns?:integer[1..8]`, `direction?:string`, `value?:string|number|boolean`, `marker?:string`

**Children**  items=radio*

**Events**  `onChange:string`

**Binding**  `value`, `onChange`

```mdx
{@body const [plan,setPlan]=DIL.useState("Monthly")}
<radio-group value={plan} onChange={setPlan}>
  <radio value="Monthly">Pay monthly</radio>
  <radio value="Annual">Pay annually</radio>
</radio-group>
<caption>Selected plan: {plan}</caption>
```

### radio

Option inside a radio group · [Run example](http://127.0.0.1:5173/#playground/radio)

Interactive mode only.

**Props**  Shared props plus `value?:string|number|boolean`, `active?:boolean`, `name?:string`

**Children**  content

**Events**  None

```mdx
{@body const [plan,setPlan]=DIL.useState("Monthly")}
<radio-group value={plan} onChange={setPlan}>
  <radio value="Monthly">Pay monthly</radio>
  <radio value="Annual">Pay annually</radio>
</radio-group>
<caption>Selected plan: {plan}</caption>
```

### rating

Five-star rating with an integer value from 0 to 5 · [Run example](http://127.0.0.1:5173/#playground/rating)

Interactive mode only.

**Props**  `value:integer[0..5]`, `label?:string`, `disabled?:boolean`

**Children**  None

**Events**  `onChange:integer[0..5]`

**Binding**  `value`, `onChange`

```mdx
{@body const [score,setScore]=DIL.useState(3)}
<card title="Reading experience">
  <rating label="Was this article helpful?"
    value={score} onChange={setScore}/>
  <row justify="between">
    <caption>Current rating</caption>
    <bold>{score} / 5</bold>
  </row>
  {#if score>=4}
    <notice tone="success">Thank you for your feedback!</notice>
  {/if}
</card>
```

## Data

### stat

A metric with a label · [Run example](http://127.0.0.1:5173/#playground/stat)

Display mode accepts literal props only.

**Props**  Shared props plus `value?:string|number|boolean`, `active?:boolean`, `name?:string`

**Children**  None

**Events**  None

```mdx
<stat label="Distance this week" value={18.6} unit=" km"/>
```

### progress

Progress toward a goal · [Run example](http://127.0.0.1:5173/#playground/progress)

Display mode accepts literal props only.

**Props**  Shared props plus `min?:number`, `max?:number`, `step?:number`, `value?:number`, `ticks?:(string|number)[]`

**Children**  None

**Events**  None

```mdx
<box><text>Tasks completed 7 / 10</text><progress value={7} max={10}/></box>
```

### linechart

Line chart for trends. Clicks return a one-based index as a string · [Run example](http://127.0.0.1:5173/#playground/linechart)

Display mode accepts literal props only.

**Props**  Shared props plus `content?:object`, `data?:unknown[]`, `series?:unknown[]`, `xAxis?:unknown`, `yAxis?:unknown`, `selected?:string|number`, `chartType?:string`, `xKey?:string`

**Children**  None

**Events**  `onChange:string`

```mdx
{@body const [day,setDay]=DIL.useState("1")}
<card title="Orders this week">
  <linechart data={[{label:"Mon",value:4},{label:"Tue",value:7},{label:"Wed",value:5},{label:"Thu",value:9}]} selected={day} onChange={setDay}/>
  <caption>Selected day {day}</caption>
</card>
```

### barchart

Bar chart for comparisons. Clicks return a one-based index as a string · [Run example](http://127.0.0.1:5173/#playground/barchart)

Display mode accepts literal props only.

**Props**  Shared props plus `content?:object`, `data?:unknown[]`, `series?:unknown[]`, `xAxis?:unknown`, `yAxis?:unknown`, `selected?:string|number`, `chartType?:string`, `xKey?:string`

**Children**  None

**Events**  `onChange:string`

```mdx
{@body const [day,setDay]=DIL.useState("1")}
<card title="Orders this week">
  <barchart data={[{label:"Mon",value:4},{label:"Tue",value:7},{label:"Wed",value:5},{label:"Thu",value:9}]} selected={day} onChange={setDay}/>
  <caption>Selected day {day}</caption>
</card>
```

### chart

Chart with configurable data series. Clicks return a one-based index as a string · [Run example](http://127.0.0.1:5173/#playground/chart)

Display mode accepts literal props only.

**Props**  Shared props plus `content?:object`, `data?:unknown[]`, `series?:unknown[]`, `xAxis?:unknown`, `yAxis?:unknown`, `selected?:string|number`, `chartType?:string`, `xKey?:string`

**Children**  None

**Events**  `onChange:string`

```mdx
{@body const [day,setDay]=DIL.useState("1")}
<card title="Orders this week">
  <chart data={[{label:"Mon",value:4},{label:"Tue",value:7},{label:"Wed",value:5},{label:"Thu",value:9}]} selected={day} onChange={setDay}/>
  <caption>Selected day {day}</caption>
</card>
```

### Chart

Legacy chart using a content object. Clicks return a one-based index as a string · [Run example](http://127.0.0.1:5173/#playground/Chart)

Display mode accepts literal props only.

**Props**  Shared props plus `content?:object`, `data?:unknown[]`, `series?:unknown[]`, `xAxis?:unknown`, `yAxis?:unknown`, `selected?:string|number`, `chartType?:string`, `xKey?:string`

**Children**  None

**Events**  `onChange:string`

```mdx
{@body const [day,setDay]=DIL.useState("1")}
<card title="Orders this week">
  <Chart content={{chartType:"bar",data:[{label:"Mon",value:4},{label:"Tue",value:7},{label:"Wed",value:5},{label:"Thu",value:9}],xKey:"label"}} selected={day} onChange={setDay}/>
  <caption>Selected day {day}</caption>
</card>
```

## Media

### image

Look up an image asynchronously by keyword · [Run example](http://127.0.0.1:5173/#playground/image)

Interactive mode only.

**Props**  Shared props plus `query:string`, `alt?:string`

**Children**  None

**Events**  None

```mdx
<image query="night sky" alt="Night sky above a mountain"/>
```

### html

Wrap sandboxed HTML in paired tags · [Run example](http://127.0.0.1:5173/#playground/html)

Interactive mode only.

**Props**  Shared props

**Children**  None

**Events**  None

```mdx
<html>
  <button id="n">Clicks: 0</button>
  <script>
    let count=0
    const n=document.getElementById('n')
    n.addEventListener('click',()=>{ n.textContent="Clicks: "+(++count)+"" })
  </script>
</html>
```

### star-trails

Simulate star trails with an exposure in minutes · [Run example](http://127.0.0.1:5173/#playground/star-trails)

Interactive mode only.

**Props**  Shared props plus `minutes?:number`

**Children**  None

**Events**  `onChange:number`

```mdx
{@body const [m,setM]=DIL.useState(120)}
<card><star-trails minutes={m} onChange={setM}/><caption>Exposure of {m} minutes</caption></card>
```
