import { createElement } from "react";
import { registerView } from "../../components/define";
import {
  standardContracts,
  type StandardName,
} from "../../protocol/catalog/standard";
import { views } from "./views";
export { views as shadcnViews };
export {
  ShadcnProvider,
  type UIAction,
  type HostOptions,
  type StandardProps,
} from "./host";
export { UIProvider, type HostViews } from "../../react/UIProvider";
for (const contract of standardContracts) {
  const name = contract.name as StandardName;
  registerView(contract, (input) =>
    createElement(views[name], { ...input, name }),
  );
}
