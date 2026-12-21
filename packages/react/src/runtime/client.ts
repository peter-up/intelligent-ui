import type { Repair } from "../normalizer";
import {
  applyUpdate,
  type Frame,
  type Input,
  type Output,
  type Update,
} from "../protocol";

interface Listener {
  frame: (frame: Frame, delta: Update, repairs: readonly Repair[]) => void;
  idle: (fault: string) => void;
  fatal: (message: string) => void;
}

/** The browser side of one answer's versioned worker connection. */
export function createRuntimeClient(listener: Listener) {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), {
    type: "module",
  });
  let current: Frame | undefined;
  let pending = 0,
    timer = 0,
    closed = false;
  let fault = "";
  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    worker.onmessage = null;
    worker.onerror = null;
    worker.postMessage({ type: "close" });
    window.setTimeout(() => worker.terminate(), 500);
  }
  function fatal(message: string) {
    close();
    worker.terminate();
    listener.fatal(message);
  }
  function arm() {
    clearTimeout(timer);
    if (pending)
      timer = window.setTimeout(
        () => fatal("Execution timed out. Sandbox stopped."),
        30000,
      );
  }
  worker.onerror = () => fatal("Could not start the runtime");
  worker.onmessage = ({
    data,
  }: MessageEvent<Output & { repairs?: readonly Repair[] }>) => {
    pending--;
    arm();
    if ("error" in data) fault = data.error;
    else {
      try {
        current = applyUpdate(current, data);
      } catch (err) {
        fatal((err as Error).message);
        return;
      }
      fault = "";
      const { repairs = [], ...delta } = data;
      listener.frame(current, delta, repairs);
    }
    if (!pending) listener.idle(fault);
  };
  return {
    send(input: Input) {
      if (closed) return;
      if (++pending === 1) arm();
      worker.postMessage(input);
    },
    // An SSE stream may finish before the worker acknowledges its last program.
    flush() {
      if (!pending) listener.idle(fault);
    },
    close,
  };
}
