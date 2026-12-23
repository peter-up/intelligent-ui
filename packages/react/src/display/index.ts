import "../components/display-catalog";
import "../components/custom";
export { Display } from "../react/Display";
export { defineComponent } from "../components/define";
export type { DisplayActions } from "./actions";
export { defineAction, type ActionContract } from "./actions";
export {
  DisplayParser,
  parseDisplay,
  parseDisplayWithDiagnostics,
  type DisplayOptions,
} from "./parse";
export {
  UIProvider,
  type ButtonView,
  type HostViewProps,
  type HostViews,
} from "../react/UIProvider";

export { ShadcnProvider, type UIAction } from "../adapters/shadcn";

export type { Repair, NormalizationRules } from "../normalizer";

export {
  displayPresets,
  type DisplayProfile,
} from "../protocol/catalog/presets";
