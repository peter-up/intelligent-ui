import { registerView } from "./define";
import * as contracts from "../protocol/catalog/data";
import { formatValue } from "../renderer/format-value";
import { attributes } from "../renderer/props";
import { Chart } from "../renderer/Chart";
registerView(contracts.tag_stat, ({ props }) => (
  <div {...attributes("stat", props)}>
    <small>{props.label}</small>
    <div>{formatValue(props.value, props.unit)}</div>
  </div>
));
registerView(contracts.tag_progress, ({ props }) => (
  <progress value={props.value ?? props.min ?? 0} max={props.max ?? 100} />
));
for (const contract of contracts.charts) {
  const name = contract.name;
  registerView(contract, ({ props, emit }) => (
    <Chart type={name} p={props} change={(v) => emit("onChange", v)} />
  ));
}
