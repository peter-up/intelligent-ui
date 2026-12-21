import { createRoot } from "react-dom/client";
import { Display } from "@intelligent-ui/react/display";
import "@intelligent-ui/react/styles.css";

// A saved report. The host owns the button and the destination.
const source = `The cart sold **128 coffees** this week. Friday was the busiest day.

<grid columns={2}>
  <stat label="Coffees sold" value={128}/>
  <stat label="Revenue" value="$384"/>
</grid>
<barchart data={[{"label":"Mon","value":18},{"label":"Tue","value":24},{"label":"Wed","value":22},{"label":"Thu","value":28},{"label":"Fri","value":36}]}/>
<button action="plan">Plan the next pop-up</button>`;

createRoot(document.getElementById("example")!).render(
  <Display
    source={source}
    actions={{ plan: () => location.assign("./embed.html") }}
  />,
);
