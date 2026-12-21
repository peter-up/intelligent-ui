import type { Turn } from "./threads";
import { savedSource } from "./threads";
import { load, save, toast } from "./storage";
import {
  latestSnapshot,
  type State,
  type ConversationRequest,
  type HistoryEntry,
} from "@intelligent-ui/react/protocol";
export const transmit = (url: string, body: unknown, signal?: AbortSignal) =>
  fetch("/api" + url, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
    signal,
  });
const session = crypto.randomUUID();

export function requestFor(
  turn: Turn,
  history: Turn[],
  mode: { slow: boolean; captured?: boolean },
): ConversationRequest {
  const prior =
    turn.source !== undefined || turn.example ? [] : history.slice(-5);
  return {
    question: turn.question,
    mode: turn.mode ?? "interactive",
    profile: turn.profile,
    verbosity: turn.verbosity,
    example: turn.example,
    source: turn.example ? undefined : turn.source,
    stream: mode.slow,
    captured: mode.captured,
    history: prior.flatMap<HistoryEntry>((t) => [
      { role: "user", content: t.question },
      { role: "assistant", content: savedSource(t) },
    ]),
    genui_state_snapshots:
      turn.mode === "display"
        ? undefined
        : latestSnapshot(
            prior.map(({ id }) => ({ message_id: id })),
            (id) => load<State | undefined>(id, undefined),
          ),
  };
}

export function viewState(id: string) {
  const initial = load<State>(id, {});
  let last = JSON.stringify(initial),
    timer = 0;
  return {
    initial,
    update(state: State) {
      const serialized = JSON.stringify(state);
      if (serialized === last) return;
      last = serialized;
      save(id, state);
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        void transmit(
          "/message/" + encodeURIComponent(id) + "/dil/view_state",
          {
            client_session_id: session,
            updates: [
              { scope: "root", state, client_update_id: crypto.randomUUID() },
            ],
          },
        )
          .then((r) => {
            if (!r.ok) toast("状态只保存在本机");
          })
          .catch(() => toast("状态只保存在本机"));
      }, 220);
    },
    close() {
      clearTimeout(timer);
    },
  };
}
