import { registerView } from "./define";
import * as contracts from "../protocol/catalog/typography";
import { formatValue } from "../renderer/format-value";
import { Prose } from "../renderer/LazyProse";
import { createElement } from "react";
import { str, attributes } from "../renderer/props";
import { iconFor } from "../renderer/icons";
for (const contract of contracts.texts) {
  const name = contract.name;
  registerView(contract, ({ props, children }) => (
    <span
      {...attributes(name, props)}
      style={{ fontWeight: props.weight === "medium" ? 550 : undefined }}
    >
      {name === "metric" && children == null ? (
        formatValue(props.value, props.unit)
      ) : (
        <>
          {children ?? str(props.value)}
          {props.unit}
        </>
      )}
    </span>
  ));
}
registerView(contracts.tag_bold, ({ children }) => <strong>{children}</strong>);
for (const contract of contracts.changes) {
  const name = contract.name;
  registerView(contract, ({ props, children }) =>
    props.active ? createElement(name, null, children) : children,
  );
}
registerView(contracts.tag_icon, ({ props }) => {
  const Icon = iconFor(props.name ?? "");
  return (
    <Icon {...attributes("icon", props)} size={props.size === "lg" ? 22 : 16} />
  );
});
registerView(contracts.tag_notice, ({ props, children }) => (
  <div className="notice" data-tone={props.tone ?? "info"}>
    {children}
  </div>
));
registerView(contracts.tag_markdown, ({ text }) => <Prose>{text}</Prose>);
registerView(contracts.tag_MemoryCite, () => null);
