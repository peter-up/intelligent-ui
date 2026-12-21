import type { Repair } from "../normalizer";
import { DisplayParser } from "../display/parse";
import {
  type RenderMode,
  messages,
  diff,
  type Frame,
  type Input,
  type ModelRequest,
  type Program,
  type State,
  type Update,
} from "../protocol";
import { createRuntimeClient } from "./client";

export type UIEvent = Extract<Input, { type: "event" }>;
export interface UIResult {
  mode: RenderMode;
  source: string;
  program?: Program;
  modelRequest?: ModelRequest;
  frame?: Frame;
  diagnostics?: readonly string[];
  repairs?: readonly Repair[];
  metrics?: { revision: number; patches: number; bytes: number };
  busy: boolean;
  error: string;
}
export interface SessionOptions {
  mode?: RenderMode;
  components?: readonly string[];
  /** Original turn text for conservative Display recovery. */
  request?: string;
  onUpdate?: (update: Update) => void;
  /** Must return the SSE response produced by compileStream. */
  connect: (signal: AbortSignal) => Promise<Response>;
  initialState?: State;
  onState?: (state: State) => void;
  /** A request for user approval. The session never writes the clipboard. */
  onCopyRequest?: (text: string) => void;
  onFinish?: (answer: UIResult) => void;
}

export function emptyResult(mode: RenderMode = "interactive"): UIResult {
  return { mode, source: "", busy: true, error: "" };
}

// Network completion and worker completion are independent. Stopping the
// stream leaves the last committed controls alive. Closing tears down both.
export function createUISession(
  options: SessionOptions,
  publish: (answer: UIResult) => void,
  createClient = createRuntimeClient,
) {
  const controller = new AbortController();
  const { signal } = controller;
  const answer = emptyResult(options.mode);
  let closed = false,
    ended = false,
    streamError = "";
  const notify = () => {
    if (!closed) publish({ ...answer });
  };
  let runtime: ReturnType<typeof createClient> | undefined;
  let mode = options.mode;
  function settle(fault: string) {
    if (!ended || closed) return;
    const first = answer.busy;
    const error = streamError || fault;
    if (!first && answer.error === error) return;
    answer.busy = false;
    answer.error = error;
    notify();
    if (first) options.onFinish?.({ ...answer });
  }
  function commit(frame: Frame, delta: Update) {
    answer.frame = frame;
    answer.metrics = {
      revision: delta.revision,
      patches: delta.edits.length,
      bytes: new TextEncoder().encode(JSON.stringify(delta)).length,
    };
    answer.error = streamError;
    notify();
    options.onUpdate?.(delta);
  }
  function startRuntime() {
    return createClient({
      frame(frame: Frame, delta: Update, repairs: readonly Repair[] = []) {
        answer.repairs = repairs;
        commit(frame, delta);
        if (delta.state) options.onState?.(frame.state);
        if (delta.copy) options.onCopyRequest?.(delta.copy);
      },
      idle: settle,
      fatal(message) {
        controller.abort();
        ended = true;
        streamError = message;
        settle(message);
      },
    });
  }
  function finish(error = "") {
    if (closed || ended) return;
    ended = true;
    streamError = error;
    if (runtime) runtime.flush();
    else settle("");
  }
  async function consume() {
    const response = await options.connect(signal);
    let lastDisplay = "";
    let parser: DisplayParser | undefined;
    let components = options.components;
    let pinned = false;
    let lastCode: string | undefined, lastPool: unknown;
    for await (const message of messages(response)) {
      if (signal.aborted) return;
      answer.source = message.content.parts[0];
      answer.modelRequest ??= message.metadata.modelRequest;
      if (message.error) {
        finish(message.error);
        return;
      }
      // Pin the mode at the start. An explicit display policy always wins,
      // even if a remote stream also supplies executable metadata.
      mode ??=
        message.metadata.source_format === "display"
          ? "display"
          : "interactive";
      answer.mode = mode;
      if (!pinned) {
        pinned = true;
        const server = message.metadata.components;
        if (server)
          components = components
            ? components.filter((x) => server.includes(x))
            : server;
      }
      if (mode === "display") {
        const final = message.status === "finished_successfully";
        if (answer.source === lastDisplay && !final) continue;
        if (!answer.source && !final) continue;
        if (!parser || !answer.source.startsWith(lastDisplay)) {
          parser = new DisplayParser({ components, request: options.request });
          lastDisplay = "";
        }
        parser.write(answer.source.slice(lastDisplay.length));
        lastDisplay = answer.source;
        const tree = final ? parser.finish() : parser.snapshot();
        const frame = {
          tree,
          state: {},
          revision: (answer.frame?.revision ?? 0) + 1,
        };
        answer.diagnostics = parser.diagnostics.slice();
        answer.repairs = parser.repairs.slice();
        commit(frame, diff(answer.frame, frame));
        continue;
      }
      const program = message.metadata.model_dil_v2;
      if (!program) continue;
      answer.program = program;
      if (program.code === lastCode && program.constants === lastPool) continue;
      runtime ??= startRuntime();
      runtime.send({
        type: "install",
        components,
        program,
        state: lastCode === undefined ? options.initialState : undefined,
      });
      lastCode = program.code;
      lastPool = program.constants;
    }
    if (!signal.aborted) finish();
  }
  void consume().catch((error) => {
    if (!signal.aborted)
      finish(error instanceof Error ? error.message : String(error));
  });
  return {
    send(event: UIEvent) {
      if (!closed) runtime?.send(event);
    },
    stop() {
      controller.abort();
      finish();
    },
    close() {
      if (closed) return;
      closed = true;
      controller.abort();
      runtime?.close();
    },
  };
}
