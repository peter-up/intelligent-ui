import type {
  PromptVerbosity,
  RenderMode,
  DisplayProfile,
  Program,
  State,
  ModelRequest,
} from "@intelligent-ui/react/protocol";
import { examples } from "../examples";
import { load, copy } from "./storage";
export type Turn = {
  profile?: DisplayProfile;
  verbosity?: PromptVerbosity;
  mode?: RenderMode;
  id: string;
  question: string;
  source?: string;
  example?: string;
  captured?: boolean;
  stream?: boolean;
  // null: local source. Missing: an older turn with no recorded request.
  modelRequest?: ModelRequest | null;
};
export type Thread = { id: string; title: string; turns: Turn[] };
export type Inspect = {
  repairs?: readonly import("@intelligent-ui/react/normalizer").Repair[];
  showPrompt?: boolean;
  diagnostics?: readonly string[];
  metrics?: { revision: number; patches: number; bytes: number };
  turn: Turn;
  source: string;
  p?: Program;
  state?: State;
};
export const builtins: Thread[] = examples.map((e) => ({
  id: e.id,
  title: e.title,
  turns: [
    {
      id: e.id,
      question: e.question,
      example: e.id,
      mode: e.mode ?? "interactive",
    },
  ],
}));
export const blank = (): Thread => ({
  id: crypto.randomUUID(),
  title: "新聊天",
  turns: [],
});

export function savedSource(turn: Turn) {
  return turn.source ?? load(turn.id + "-source", "");
}
export function shareThread(thread: Thread) {
  if (builtins.includes(thread)) {
    copy(location.origin + "/#" + thread.id);
    return;
  }
  const link = document.createElement("a");
  link.download = thread.title + ".md";
  link.href = URL.createObjectURL(
    new Blob([
      thread.turns
        .map((t) => "## " + t.question + "\n\n" + savedSource(t))
        .join("\n\n"),
    ]),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 500);
}

export type Modal = "search" | "gallery" | "model" | "more" | "add" | "";
export type Navigation = {
  threads: Thread[];
  sidebarItem: (t: Thread) => React.ReactNode;
  go: (t: Thread) => void;
  open: (modal: Modal) => void;
  model: string;
  sourceEditor: () => void;
};
