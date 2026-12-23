export { Display } from "./Display";
export type { DisplayActions } from "../display/actions";
export type { RenderMode } from "../protocol";
export { useUIStream } from "./useUIStream";
export { Renderer } from "../renderer/Renderer";
export { defineComponent } from "../components";
export type { UIResult, UIEvent, SessionOptions } from "../runtime/session";
export type { Frame, State } from "../protocol";
export { defineAction, type ActionContract } from "../display/actions";
export {
  DisplayParser,
  parseDisplay,
  parseDisplayWithDiagnostics,
  type DisplayOptions,
} from "../display/parse";
export {
  UIProvider,
  type ButtonView,
  type HostViewProps,
  type HostViews,
} from "./UIProvider";

export { ShadcnProvider, type UIAction } from "../adapters/shadcn";

export type { Repair, NormalizationRules } from "../normalizer";

export {
  displayPresets,
  type DisplayProfile,
} from "../protocol/catalog/presets";
