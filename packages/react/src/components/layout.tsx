import { Card } from "../adapters/shadcn/ui/card";
import { registerView } from "./define";
import * as contracts from "../protocol/catalog/layout";
import { layoutStyle, length, attributes } from "../renderer/props";
for (const contract of contracts.layouts) {
  const name = contract.name;
  const Container = name === "card" ? Card : "div";
  registerView(contract, ({ props, children }) => (
    <Container
      {...attributes(name, props)}
      style={layoutStyle(name, props)}
      className={`layout ${props.border || name === "card" ? "bordered" : ""}`}
    >
      {props.title && <strong>{props.title}</strong>}
      {children}
    </Container>
  ));
}
registerView(contracts.tag_divider, () => <hr />);
registerView(contracts.tag_list, ({ children }) => <ol>{children}</ol>);
registerView(contracts.tag_list_item, ({ children }) => <li>{children}</li>);
registerView(contracts.tag_table, ({ children }) => (
  <div className="scroller">
    <table>
      <tbody>{children}</tbody>
    </table>
  </div>
));
registerView(contracts.tag_table_row, ({ children }) => <tr>{children}</tr>);
registerView(contracts.tag_table_cell, ({ props, children }) => (
  <td
    style={{
      width: length(props.width),
      textAlign: props.align === "end" ? "right" : "left",
    }}
  >
    {children}
  </td>
));
