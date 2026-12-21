import { readFileSync } from "node:fs";
import type { Snapshot } from "../protocol";

// Only static instructions enter the system role. The strategy controls the
// encoding of the final user message, never the message roles or transport.
export interface StateInjection {
  readonly instructions: string;
  encode(question: string, snapshots: readonly Snapshot[]): string;
}

export const jsonState: StateInjection = {
  instructions: readFileSync(
    new URL("../../../../prompts/state-json.md", import.meta.url),
    "utf8",
  ).trim(),
  encode: (question, snapshots) =>
    JSON.stringify({ genui_state_snapshots: snapshots, question }),
};

export const noState: StateInjection = {
  instructions: "",
  encode: (question) => question,
};

export function stateInjection(mode = "json"): StateInjection {
  switch (mode) {
    case "json":
      return jsonState;
    case "none":
      return noState;
    default:
      throw Error("IUI_STATE_INJECTION must be json or none");
  }
}
