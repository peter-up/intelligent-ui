import { registerView } from "./define";
import * as contracts from "../protocol/catalog/media";
import { lazy, Suspense } from "react";
// These views use browser APIs. Import them only when React mounts them.
const ImageSlot = lazy(() =>
  import("../renderer/ImageSlot").then((m) => ({ default: m.ImageSlot })),
);
const InteractiveHTML = lazy(() =>
  import("../renderer/InteractiveHTML").then((m) => ({
    default: m.InteractiveHTML,
  })),
);
const Sky = lazy(() =>
  import("../renderer/Sky").then((m) => ({ default: m.Sky })),
);
registerView(contracts.tag_image, ({ props }) => (
  <ImageSlot key={props.query} query={props.query} alt={props.alt ?? ""} />
));
registerView(contracts.tag_html, ({ props }) => (
  <InteractiveHTML key={props.source} source={props.source} />
));
registerView(contracts.tag_star_trails, ({ props, emit }) => (
  <Suspense
    fallback={
      <div className="sky" aria-busy="true">
        <canvas aria-hidden="true" width={1600} height={688} />
      </div>
    }
  >
    <Sky
      minutes={Math.max(0, Math.min(props.minutes ?? 0, 360))}
      change={(v) => emit("onChange", v)}
    />
  </Suspense>
));
