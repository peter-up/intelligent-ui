import { slot } from "./host";
import { useLabelText } from "./host";
import { useEnglish } from "./host";
import { useContext, useId, useState, type ReactNode } from "react";
import { DayPicker, type DateRange } from "react-day-picker";
import { format, parseISO, isValid } from "date-fns";
import { str } from "../../renderer/props";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Label } from "./ui/label";
import { Checkbox } from "./ui/checkbox";
import { Switch } from "./ui/switch";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";
import { Slider } from "./ui/slider";
import { createContext } from "react";
import {
  useAction,
  useField,
  useFieldId,
  array,
  words,
  FormContext,
  LabelContext,
  type StandardProps,
} from "./host";

export function Form(v: StandardProps) {
  const action = useAction(v);
  const nested = useContext(FormContext);
  if (nested) return <div>{v.children}</div>;
  return (
    <FormContext.Provider value={true}>
      <form
        className="iui-flow"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const entries = Array.from(new Set(fd.keys())).map((k) => {
            const values = fd.getAll(k).map(String);
            return [k, values.length > 1 ? values : values[0]];
          });
          action("submit", Object.fromEntries(entries));
        }}
      >
        {v.children}
      </form>
    </FormContext.Provider>
  );
}
export function FormControl(v: StandardProps) {
  const labelText = useLabelText();
  const id = useId();
  return (
    <div data-iui-field="" className="iui-flow iui-tight">
      <Label htmlFor={id}>{labelText(v.props.label)}</Label>
      <LabelContext.Provider value={id}>{v.children}</LabelContext.Provider>
      {v.props.hint != null && <small>{labelText(v.props.hint)}</small>}
    </div>
  );
}
export function TextInput(v: StandardProps) {
  const labelText = useLabelText();
  const { props: p } = v;
  const [value, change] = useField(v, str(p.value));
  const id = useFieldId();
  const attrs = {
    id,
    name: str(p.name),
    placeholder: labelText(p.placeholder),
    value,
    required: array(p.rules).includes("required"),
  };
  return v.name === "Input" ? (
    <Input
      {...attrs}
      type={str(p.type) || "text"}
      onChange={(e) => change(e.target.value)}
    />
  ) : (
    <Textarea
      {...attrs}
      rows={Math.min(25, Math.max(1, Number(p.rows) || 3))}
      onChange={(e) => change(e.target.value)}
    />
  );
}
export function Select(v: StandardProps) {
  const labelText = useLabelText();
  const en = useEnglish();

  const { props: p } = v;
  const [value, change] = useField(v, str(p.value));
  const choices = slot(v, "items");
  const id = useFieldId();
  return (
    <select
      id={id}
      aria-label={labelText(p.placeholder || p.name)}
      className="iui-select"
      name={str(p.name)}
      value={value}
      required={array(p.rules).includes("required")}
      onChange={(e) => change(e.target.value)}
    >
      <option value="" disabled>
        {labelText(p.placeholder) || (en ? "Select an option" : "请选择")}
      </option>
      {choices.map((c, i) => (
        <option key={i} value={str(c.props.value)}>
          {labelText(c.props.label)}
        </option>
      ))}
    </select>
  );
}
export function DatePicker(v: StandardProps) {
  const en = useEnglish();

  const [value, change] = useField(v, words(v.props.value));
  const id = useFieldId();
  const dateTime =
    /time/i.test(str(v.props.name)) || value.some((d) => /T\d\d:\d\d/.test(d));
  return (
    <div className="iui-row">
      {(v.props.mode === "range" ? [0, 1] : [0]).map((i) => (
        <input
          type={dateTime ? "datetime-local" : "date"}
          className="iui-select"
          id={i ? id + "-end" : id}
          min={i ? value[0] : undefined}
          name={str(v.props.name)}
          aria-label={
            str(v.props.name) + (i ? (en ? " end date" : " 结束日期") : "")
          }
          key={i}
          value={
            dateTime && value[i]?.length === 10
              ? value[i] + "T00:00"
              : (value[i] ?? "")
          }
          onChange={(e) => {
            const next = [...value];
            next[i] = e.target.value;
            change(next);
          }}
        />
      ))}
    </div>
  );
}
export function Range(v: StandardProps) {
  const labelText = useLabelText();
  const p = v.props;
  const [value, change] = useField(
    v,
    array(p.value ?? p.defaultValue ?? [p.min]).map(Number),
  );
  const id = useFieldId();
  return (
    <div className="iui-flow">
      <Label htmlFor={id}>
        {labelText(p.label ?? p.name)} · {value.join(" – ")}
      </Label>
      <Slider
        id={id}
        name={str(p.name)}
        value={value}
        min={Number(p.min)}
        max={Number(p.max)}
        step={Number(p.step) || 1}
        onValueChange={change}
        aria-label={labelText(p.label ?? p.name)}
      />
    </div>
  );
}
const Group = createContext<{
  name: string;
  selected: string[];
  change: (next: string[]) => void;
} | null>(null);
export function OptionGroup(v: StandardProps) {
  const name = str(v.props.name);
  const [selected, change] = useField(
    v,
    v.props.value === undefined
      ? slot(v, "items")
          .filter((n) => n.props.defaultChecked)
          .map((n) => str(n.props.name))
      : words(v.props.value),
  );
  const [single, select] = useField(
    v,
    str(v.props.value ?? v.props.defaultValue),
  );
  const id = useFieldId();
  const wrap = (children: ReactNode) => (
    <Group.Provider value={{ name, selected, change }}>
      {children}
    </Group.Provider>
  );
  return wrap(
    v.name === "RadioGroup" ? (
      <RadioGroup id={id} name={name} value={single} onValueChange={select}>
        {v.children}
      </RadioGroup>
    ) : (
      <div id={id} className="iui-flow" role="group" aria-label={name}>
        {v.children}
      </div>
    ),
  );
}
export function OptionItem(v: StandardProps) {
  const labelText = useLabelText();
  const group = useContext(Group);
  const id = useId(),
    p = v.props;
  const name = str(p.name ?? p.value);
  const [local, set] = useState(!!p.defaultChecked);
  const checked = group ? group.selected.includes(name) : local;
  function update(enabled: boolean) {
    if (group)
      group.change(
        enabled
          ? [...group.selected, name]
          : group.selected.filter((k) => k !== name),
      );
    else set(enabled);
  }
  const common = { id, value: name, name: group?.name ?? name, checked };
  const radio = v.name === "RadioItem" && group;
  return (
    <div className="iui-choice">
      {radio ? (
        <RadioGroupItem id={id} value={name} />
      ) : v.name === "SwitchItem" ? (
        <Switch {...common} onCheckedChange={update} />
      ) : (
        <Checkbox
          {...common}
          onCheckedChange={(next) => update(next === true)}
        />
      )}
      <div>
        <Label htmlFor={id}>{labelText(p.label ?? name)}</Label>
        {p.description != null && <small>{labelText(p.description)}</small>}
      </div>
    </div>
  );
}
export function Calendar(v: StandardProps) {
  const action = useAction(v);
  const start = parseISO(str(v.props.defaultMonth));
  const [single, one] = useState<Date>();
  const [many, multiple] = useState<Date[]>([]);
  const [span, range] = useState<DateRange>();
  const iso = (d: Date) => format(d, "yyyy-MM-dd");
  const common = {
    defaultMonth: isValid(start) ? start : undefined,
    numberOfMonths: Math.min(
      3,
      Math.max(1, Number(v.props.numberOfMonths) || 1),
    ),
    captionLayout:
      v.props.captionLayout === "dropdown"
        ? ("dropdown" as const)
        : ("label" as const),
  };
  return (
    <div className="iui-scroll">
      {v.props.mode === "range" ? (
        <DayPicker
          {...common}
          mode="range"
          selected={span}
          onSelect={(r) => {
            range(r);
            action(
              "change",
              [r?.from, r?.to].filter((d): d is Date => !!d).map(iso),
            );
          }}
        />
      ) : v.props.mode === "multiple" ? (
        <DayPicker
          {...common}
          mode="multiple"
          selected={many}
          onSelect={(d) => {
            multiple(d ?? []);
            action("change", (d ?? []).map(iso));
          }}
        />
      ) : (
        <DayPicker
          {...common}
          mode="single"
          selected={single}
          onSelect={(d) => {
            one(d);
            action("change", d ? iso(d) : null);
          }}
        />
      )}
    </div>
  );
}
