export {
  normalizeProps,
  normalizeTree,
  type NormalizationRules,
  type Repair,
  type RepairCode,
} from "../normalizer";
export { latestSnapshot } from "./snapshots";
export { MAX_SOURCE_LENGTH, promptLevels } from "./types";
export type * from "./types";
export { applyDelta, events, messages } from "./stream";
export { applyUpdate, controls, diff } from "./reconcile";
export { encodeUI, decodeUI, type UIRecord } from "./codec";
export {
  defineComponent,
  defineContract,
  resolveChildren,
  describeChildren,
  describeShorthand,
  type ChildContract,
  type ChildSlots,
  type ChildSlot,
  type Shorthand,
  type PromptHint,
  type ComponentPrompt,
  catalog,
  publicComponents,
  type ContractConfig,
  type ComponentEntry,
} from "./catalog";
export { defineAction, type ActionContract } from "./actions";
export {
  standardContracts,
  standardNames,
  standardCatalog,
  isStandard,
  standardSlots,
  type StandardName,
} from "./catalog/standard";

export {
  displayPresets,
  type DisplayProfile,
} from "../protocol/catalog/presets";
