import { defineComponent } from "./define";
import { z } from "zod";

const score = z.number().int().min(0).max(5);
export const tag_rating = defineComponent({
  name: "rating",
  children: { kind: "none" },
  description: "Five-star rating with an integer value from 0 to 5",
  category: "Inputs",
  props: z.object({
    value: score,
    label: z.string().optional(),
    disabled: z.boolean().optional(),
  }),
  events: { onChange: score },
  binding: { prop: "value", event: "onChange", initial: 0 },
  example: `{@body const [score,setScore]=DIL.useState(3)}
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
</card>`,
});
