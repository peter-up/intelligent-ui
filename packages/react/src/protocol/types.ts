export const promptLevels = ["minimal", "compact", "detailed"] as const;
export type PromptVerbosity = (typeof promptLevels)[number];
export type RenderMode = "interactive" | "display";
export const MAX_SOURCE_LENGTH = 80_000;
export type State = Record<string, unknown>;
export type Program = {
  code: string;
  constants: Record<string, string>;
  fallbackMarkdown: string;
  recoveryDiagnostics: string[];
  requiredComponents: string[];
  appData?: State;
};
// Only the chat body is inspectable. Credentials and transport headers stay server-side.
export type ModelRequest = {
  model: string;
  stream: true;
  messages: { role: "system" | "user" | "assistant"; content: string }[];
};
export type WireMessage = {
  content: { parts: string[] };
  metadata: {
    source_format?: string;
    components?: readonly string[];
    model_dil_v2?: Program;
    modelRequest?: ModelRequest;
  };
  status: string;
};
export type Patch = {
  p?: string;
  o: "add" | "replace" | "append" | "remove" | "patch";
  v?: unknown;
};
export type Frame = {
  tree: Child[];
  state: State;
  copy?: string;
  revision: number;
};
export type Child = string | VNode;
export type VNode = {
  type: string;
  props: Record<string, unknown>;
  children: Child[];
  events: Record<string, string>;
};
export type EventValue =
  string | number | boolean | null | EventValue[] | { [k: string]: EventValue };
export type Input =
  | {
      type: "event";
      revision?: number;
      target: string;
      value?: EventValue;
    }
  | {
      type: "install";
      program: Program;
      state?: State;
      components?: readonly string[];
    };
// Indices refer to the result of the preceding order operation, never to the
// previous frame. A moved keyed child is referenced by its old index.
export type Edit =
  | { kind: "append"; path: number[]; items: Child[] }
  | { kind: "set"; path: number[]; value: Child }
  | {
      kind: "props";
      path: number[];
      props: VNode["props"];
      events: VNode["events"];
    }
  | { kind: "order"; path: number[]; items: (number | { insert: Child })[] };
export type Update = {
  base: number;
  revision: number;
  edits: Edit[];
  state?: State;
  copy?: string;
};
export type Output = Update | { error: string };
export type Asset = { src: string; title: string; credit?: string };
export type HistoryEntry = { role: "user" | "assistant"; content: string };
export type Snapshot = { message_id: string; root: State };
export type ConversationRequest = {
  profile?: import("./catalog/presets").DisplayProfile;
  verbosity?: PromptVerbosity;
  mode?: RenderMode;
  question: string;
  source?: string;
  example?: string;
  stream?: boolean;
  captured?: boolean;
  history?: HistoryEntry[];
  genui_state_snapshots?: Snapshot[];
};
