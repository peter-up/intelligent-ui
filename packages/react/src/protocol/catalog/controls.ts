import { defineComponent } from "./define";
import { z } from "zod";
import {
  base,
  caption,
  choices,
  dim,
  flag,
  layout,
  num,
  range,
  text,
} from "./schemas";
const category = "Inputs";
const numeric = range.refine((p) => (p.max ?? 100) > (p.min ?? 0), {
  path: ["max"],
  message: "The upper bound must exceed the lower bound",
});
const numberBinding = { prop: "value", event: "onChange", initial: 0 } as const;
const stringBinding = {
  prop: "value",
  event: "onChange",
  initial: "",
} as const;
export const tag_button = defineComponent({
  name: "button",
  children: { kind: "content" },
  displayAction: true,
  display: true,
  category,
  displayDescription: "Invoke a registered host action",
  description: "Run a callback on click",
  minimalProps: ["action", "value", "params"],
  props: caption.extend({
    params: z.json().optional(),
    action: z
      .string()
      .regex(/^[a-z][a-z0-9_-]{0,63}$/i)
      .optional(),
  }),
  events: { onClick: z.void(), onPress: z.void() },
  example: `{@body const [n,setN]=DIL.useState(0)}
<row><button onClick={()=>setN(n+1)}>Add one</button><text>Clicks: {n}</text></row>`,
});

export const tag_input = defineComponent({
  name: "input",
  children: { kind: "none" },
  category,
  description: "Single-line text input",
  props: base.extend({ value: dim.optional(), placeholder: text.optional() }),
  events: { onChange: text },
  binding: stringBinding,
  example: `{@body const [name,setName]=DIL.useState("")}
<input placeholder="Enter your name" value={name} onChange={setName}/>
<text>Hello, {name||"friend"}!</text>`,
});

export const tag_checkbox = defineComponent({
  name: "checkbox",
  children: { kind: "content" },
  category,
  description: "Checkbox with a boolean value",
  props: base.extend({
    checked: flag.optional(),
    lineThrough: flag.optional(),
  }),
  events: { onChange: flag },
  binding: { prop: "checked", event: "onChange", initial: false },
  example: `{@body const [ok,setOK]=DIL.useState(false)}
<checkbox checked={ok} onChange={setOK}>Finish today's exercise</checkbox>
<caption>{ok?"Done":"Pending"}</caption>`,
});

export const tag_slider = defineComponent({
  name: "slider",
  children: { kind: "none" },
  category,
  description: "Drag to select a value in a range",
  props: numeric,
  events: { onChange: num },
  binding: numberBinding,
  example: `{@body const [v,setV]=DIL.useState(40)}
<card><text>Volume {v}%</text><slider label="Volume" min={0} max={100} step={5} value={v} onChange={setV} ticks={["Mute","50%","Max"]}/></card>`,
});

export const tag_stepper = defineComponent({
  name: "stepper",
  children: { kind: "none" },
  category,
  description: "Adjust a quantity with plus and minus buttons",
  props: numeric,
  events: { onChange: num },
  binding: numberBinding,
  promptExample: "Quantity and derived values",
  example: `{@body const [n,setN]=DIL.useState(3)}
<card title="Scale a recipe">
  <row justify="between">
    <text>Servings</text>
    <stepper label="Servings" min={1} max={12} value={n} onChange={setN}/>
  </row>
  <stat label="Flour" value={n*75} unit=" g"/>
</card>`,
});

export const tag_select = defineComponent({
  name: "select",
  children: { kind: "none" },
  category,
  description: "Dropdown that returns a single string",
  props: choices,
  events: { onChange: text },
  binding: stringBinding,
  example: `{@body const [city,setCity]=DIL.useState("Beijing")}
<select options={["Beijing","Shanghai","Hangzhou"]} value={city} onChange={setCity}/>
<text>Destination · {city}</text>`,
});

export const tag_segmented_control = defineComponent({
  name: "segmented-control",
  children: { kind: "none" },
  category,
  description: "Segmented control that returns a single string",
  props: choices,
  events: { onChange: text },
  binding: stringBinding,
  promptExample: "Switch units",
  example: `{@body const [unit,setUnit]=DIL.useState("km")}
<segmented-control block options={["km","mi"]} value={unit} onChange={setUnit}/>
<text>{unit==="km"?"5 km":"3.11 mi"}</text>`,
});

const radioExample = `{@body const [plan,setPlan]=DIL.useState("Monthly")}
<radio-group value={plan} onChange={setPlan}>
  <radio value="Monthly">Pay monthly</radio>
  <radio value="Annual">Pay annually</radio>
</radio-group>
<caption>Selected plan: {plan}</caption>`;
export const tag_radio_group = defineComponent({
  name: "radio-group",
  children: { kind: "collection", accept: ["radio"] },
  category,
  description: "Radio group with a shared value",
  props: layout,
  minimalProps: ["value"],
  events: { onChange: text },
  binding: stringBinding,
  example: radioExample,
});

export const tag_radio = defineComponent({
  name: "radio",
  children: { kind: "content" },
  category,
  description: "Option inside a radio group",
  props: caption,
  example: radioExample,
});
