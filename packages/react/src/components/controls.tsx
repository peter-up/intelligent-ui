import { Button as DefaultButton } from "../adapters/shadcn/ui/button";
import { registerView } from "./define";
import * as contracts from "../protocol/catalog/controls";
import { useButtonView } from "../react/UIProvider";
import { useDisplayAction } from "../display/actions";
import { createContext, useContext } from "react";
import { Minus, Plus } from "lucide-react";
import { attributes, str, layoutStyle } from "../renderer/props";
import { Check, EditorInput, Range } from "../renderer/inputs";
import type { z } from "zod";
import type { choices } from "./schemas";
function options(p: z.output<typeof choices>) {
  return (p.options ?? []).map((o) =>
    typeof o === "object"
      ? { label: o.label, value: str(o.value) }
      : { label: str(o), value: str(o) },
  );
}
const RadioContext = createContext<{
  value: string;
  change: (s: string) => void;
} | null>(null);
registerView(
  contracts.tag_button,
  function Button({ props, children, emit, bound, text }) {
    const slot = useButtonView();
    const ButtonView = slot === "button" ? DefaultButton : slot;
    const structured = props.params !== undefined;
    // value may double as a label, but a structured payload must never be shown.
    const captionText = props.label?.trim() ? props.label : str(props.value);
    const title = children ?? captionText;
    const unnamed = props.action && !text.trim() && !captionText.trim();
    const action = useDisplayAction(
      props.action,
      structured ? props.params : str(props.value ?? props.label ?? text),
      structured,
    );
    const click = props.action
      ? action
      : () => emit(bound("onClick") ? "onClick" : "onPress");
    return (
      <ButtonView
        type="button"
        {...attributes("button", props)}
        className={"action " + (props.variant ?? "").replace(/\W/g, "")}
        disabled={props.disabled || !click || !!unnamed}
        onClick={click}
      >
        {title}
      </ButtonView>
    );
  },
);
registerView(contracts.tag_input, ({ props, emit }) => (
  <EditorInput
    value={str(props.value)}
    placeholder={props.placeholder ?? ""}
    change={(v) => emit("onChange", v)}
  />
));
registerView(contracts.tag_checkbox, ({ props, children, emit }) => (
  <label className="choice">
    <Check checked={!!props.checked} change={(v) => emit("onChange", v)} />
    <span
      style={{
        textDecoration:
          props.checked && props.lineThrough !== false
            ? "line-through"
            : undefined,
      }}
    >
      {children ?? props.label}
    </span>
  </label>
));
registerView(
  contracts.tag_slider,
  ({
    props: { label, min = 0, max = 100, step = 1, value = min, ticks },
    emit,
  }) => (
    <div className="slider">
      <Range
        label={label ?? ""}
        min={min}
        max={max}
        step={step}
        value={value}
        change={(v) => emit("onChange", v)}
      />
      {ticks && (
        <div className="ticks">
          {ticks.map((tick, i) => (
            <span key={i}>{tick}</span>
          ))}
        </div>
      )}
    </div>
  ),
);
registerView(
  contracts.tag_stepper,
  ({
    props: { min = 0, max = 100, step = 1, value = min, disabled },
    emit,
  }) => (
    <div className="stepper">
      <button
        aria-label="Decrease"
        disabled={disabled || value <= min}
        onClick={() => emit("onChange", Math.max(min, value - step))}
      >
        <Minus />
      </button>
      {value}
      <button
        aria-label="Increase"
        disabled={disabled || value >= max}
        onClick={() => emit("onChange", Math.min(max, value + step))}
      >
        <Plus />
      </button>
    </div>
  ),
);
registerView(contracts.tag_select, ({ props, emit }) => (
  <select
    className="field"
    disabled={props.disabled}
    value={str(props.value)}
    onChange={(e) => emit("onChange", e.target.value)}
  >
    {options(props).map((o) => (
      <option key={o.value} value={o.value}>
        {o.label}
      </option>
    ))}
  </select>
));
registerView(contracts.tag_segmented_control, ({ props, emit }) => (
  <div className="segments" {...attributes("segmented-control", props)}>
    {options(props).map((o) => (
      <button
        key={o.value}
        disabled={props.disabled}
        aria-pressed={str(props.value) === o.value}
        onClick={() => emit("onChange", o.value)}
      >
        {o.label}
      </button>
    ))}
  </div>
));
registerView(contracts.tag_radio_group, ({ props, children, emit }) => (
  <RadioContext.Provider
    value={{ value: str(props.value), change: (v) => emit("onChange", v) }}
  >
    <div
      className="layout"
      {...attributes("radio-group", props)}
      style={layoutStyle("radio-group", props)}
    >
      {children}
    </div>
  </RadioContext.Provider>
));
registerView(contracts.tag_radio, function Radio({ props, children }) {
  const group = useContext(RadioContext);
  return (
    <label className="choice">
      <input
        type="radio"
        disabled={props.disabled}
        checked={group?.value === str(props.value)}
        onChange={() => group?.change(str(props.value))}
      />
      <span>{children}</span>
    </label>
  );
});
