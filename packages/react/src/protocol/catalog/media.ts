import { defineComponent } from "./define";
import { z } from "zod";
import { base, text } from "./schemas";
export const tag_image = defineComponent({
  children: { kind: "none" },
  display: false,
  name: "image",
  category: "Media",
  description: "Look up an image asynchronously by keyword",
  props: base.extend({
    query: z.string().trim().min(1).max(120),
    alt: text.optional(),
  }),
  example: '<image query="night sky" alt="Night sky above a mountain"/>',
});

export const tag_html = defineComponent({
  children: { kind: "none" },
  display: false,
  name: "html",
  category: "Media",
  description: "Wrap sandboxed HTML in paired tags",
  props: base.extend({ source: text }),
  hiddenProps: ["source"],
  example: `<html>
  <button id="n">Clicks: 0</button>
  <script>
    let count=0
    const n=document.getElementById('n')
    n.addEventListener('click',()=>{ n.textContent="Clicks: "+(++count)+"" })
  </script>
</html>`,
});

export const tag_star_trails = defineComponent({
  children: { kind: "none" },
  display: false,
  name: "star-trails",
  category: "Media",
  description: "Simulate star trails with an exposure in minutes",
  props: base.extend({ minutes: z.number().optional() }),
  events: { onChange: z.number() },
  example: `{@body const [m,setM]=DIL.useState(120)}
<card><star-trails minutes={m} onChange={setM}/><caption>Exposure of {m} minutes</caption></card>`,
});
