import type { Snapshot, State } from "./types";

type Candidate = { message_id: string; root?: State };

// Candidates are in conversation order. Choose the message first, then read
// its state. A stateless reply must never inherit an older reply's controls.
export function latestSnapshot(
  candidates: readonly Candidate[],
  readRoot: (messageId: string) => State | undefined,
): Snapshot[] {
  const last = candidates.at(-1);
  if (!last) return [];
  const root = last.root ?? readRoot(last.message_id);
  return root == null ? [] : [{ message_id: last.message_id, root }];
}
