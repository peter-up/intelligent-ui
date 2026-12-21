import { MAX_SOURCE_LENGTH, type RenderMode } from "../protocol";
import type { Patch, ModelRequest, Program } from "../protocol";

const delta = (patch: Patch) =>
  "event: delta\ndata: " + JSON.stringify(patch) + "\n\n";
const prefix = "/message/metadata/model_dil_v2";
const done = "data: [DONE]\n\n";

export interface StreamOptions {
  mode?: RenderMode;
  components?: readonly string[];
  signal?: AbortSignal;
  /** Coalesce chunks without waiting for a timer after the last chunk. */
  intervalMs?: number;
  /** Emit only the final program when false. */
  stream?: boolean;
  /** Debug only. This exposes the full model input to the client. */
  modelRequest?: ModelRequest;
  /** Optional replay adapter, never applied to provisional programs. */
  finalize?: (program: Program) => Program;
}

export const streamHeaders = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Accel-Buffering": "no",
} as const;

/** Forward display text as-is. Only interactive streams load and run the compiler. */
export async function* compileStream(
  chunks: AsyncIterable<string> | Iterable<string>,
  options: StreamOptions = {},
) {
  const {
    mode = "interactive",
    stream = true,
    intervalMs = 55,
    signal,
    modelRequest,
    finalize,
  } = options;
  if (signal?.aborted) return;
  yield delta({
    o: "add",
    v: {
      message: {
        content: { parts: [""] },
        metadata: {
          components: options.components,
          source_format: mode === "display" ? "display" : "dil",
          modelRequest,
        },
        status: "in_progress",
      },
    },
  });
  const compiler =
    mode === "display" ? null : new (await import("../compiler")).Compiler();
  let installed = false,
    pending = "",
    size = 0,
    at = -Infinity;
  function publish(final: boolean) {
    const ops: Patch[] = [];
    if (pending)
      ops.push({ p: "/message/content/parts/0", o: "append", v: pending });
    if (compiler) {
      const program = compiler.push(pending, final);
      const output = final && finalize ? finalize(program) : program;
      if (!installed) {
        ops.push({ p: prefix, o: "add", v: output });
        installed = true;
      } else {
        for (const [field, value] of Object.entries(output))
          ops.push({ p: prefix + "/" + field, o: "replace", v: value });
      }
    }
    if (final)
      ops.push({
        p: "/message/status",
        o: "replace",
        v: "finished_successfully",
      });
    at = performance.now();
    pending = "";
    return delta({ o: "patch", v: ops });
  }
  try {
    for await (const chunk of chunks) {
      if (signal?.aborted) return;
      size += chunk.length;
      if (size > MAX_SOURCE_LENGTH)
        throw new PublicStreamError("Response exceeds the length limit");
      pending += chunk;
      if (stream && performance.now() - at >= intervalMs) yield publish(false);
    }
    if (signal?.aborted) return;
    if (!size) throw new PublicStreamError("Empty response");
    yield publish(true);
  } catch (error) {
    if (signal?.aborted) return;
    // Do not serialize exception objects, stacks, provider bodies or HTTP headers.
    const message =
      error instanceof PublicStreamError
        ? error.message
        : "Could not complete the response. Please try again.";
    yield delta({
      o: "patch",
      v: [
        { p: "/message/error", o: "add", v: message },
        { p: "/message/status", o: "replace", v: "failed" },
      ],
    });
  }
  yield done;
}

export class PublicStreamError extends Error {}

/** Return a Fetch API response for a server route. No demo or key required. */
export function createUIResponse(
  chunks: AsyncIterable<string> | Iterable<string>,
  options: StreamOptions = {},
) {
  const iterator = compileStream(chunks, options);
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const next = await iterator.next();
      if (next.done) controller.close();
      else controller.enqueue(encoder.encode(next.value));
    },
    async cancel() {
      await iterator.return(undefined);
    },
  });
  return new Response(body, { headers: streamHeaders });
}
