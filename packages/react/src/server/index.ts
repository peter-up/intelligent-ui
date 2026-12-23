// Source entry for Node hosts. The demo application and fixtures are opt-in.
export { Compiler, compile, MAX_SOURCE_LENGTH } from "../compiler";
export {
  compileStream,
  createUIResponse,
  streamHeaders,
  PublicStreamError,
  type StreamOptions,
} from "./stream";
export type { RenderMode, PromptVerbosity } from "../protocol";
export {
  type DisplayActionDescriptions,
  promptFor,
  type PromptConfig,
  type PromptOptions,
  buildPrompt,
  buildDisplayPrompt,
  modelMessages,
} from "./prompt";
export { prepareGeneration, type ModelConfig } from "./model";
export {
  stateInjection,
  jsonState,
  noState,
  type StateInjection,
} from "./state-injection";

export { defineAction, type ActionContract } from "../protocol/actions";

export {
  displayPresets,
  type DisplayProfile,
} from "../protocol/catalog/presets";
