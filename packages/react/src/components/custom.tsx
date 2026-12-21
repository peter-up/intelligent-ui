import { registerView } from "./define";
import * as contracts from "../protocol/catalog/custom";
import { Star } from "lucide-react";
registerView(contracts.tag_rating, ({ props, emit }) => (
  <div className="rating" role="group" aria-label={props.label ?? "Rating"}>
    {props.label && <span>{props.label}</span>}
    <div>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={props.disabled}
          aria-label={n + " stars"}
          aria-pressed={props.value === n}
          onClick={() => emit("onChange", n)}
        >
          <Star
            fill={n <= props.value ? "#eda82e" : "none"}
            color={n <= props.value ? "#eda82e" : "#adb4be"}
          />
        </button>
      ))}
    </div>
  </div>
));
