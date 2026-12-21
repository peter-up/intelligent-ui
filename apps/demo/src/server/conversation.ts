import type { RequestHandler } from "express";
import { z } from "zod";
import {
  latestSnapshot,
  isStandard,
  standardNames,
  promptLevels,
  type State,
  type ConversationRequest,
} from "@intelligent-ui/react/protocol";
import {
  prepareGeneration,
  type ModelConfig,
} from "@intelligent-ui/react/server";
import {
  capturedProgram,
  replay,
  examples,
  localAnswer,
  capturedStream,
} from "./examples";
import { compileStream, streamHeaders } from "@intelligent-ui/react/server";

const messageId = z.string().trim().min(1);
const root = z.record(z.string(), z.unknown());
// Only this boundary accepts pre-migration clients. A missing root denotes
// a reference to the cached view_state, never a partial model snapshot.
const candidate = z.union([
  z.strictObject({ message_id: messageId, root: root.optional() }),
  z
    .strictObject({ id: messageId, state: root.optional() })
    .transform(({ id, state }) => ({ message_id: id, root: state })),
]);

const request = z.object({
  profile: z.literal("standard").optional(),
  verbosity: z.enum(promptLevels).optional(),
  mode: z.enum(["display", "interactive"]).optional(),
  question: z.string().default(""),
  source: z.string().optional(),
  example: z.string().optional(),
  stream: z.boolean().default(false),
  captured: z.boolean().default(false),
  history: z
    .array(
      z.object({ role: z.enum(["user", "assistant"]), content: z.string() }),
    )
    .default([]),
  genui_state_snapshots: z.array(candidate).default([]),
});
function responseSource(
  input: ConversationRequest,
  config: ModelConfig,
  signal: AbortSignal,
) {
  const {
    question,
    source,
    stream,
    captured,
    history = [],
    genui_state_snapshots: snapshots = [],
  } = input;
  const demo = examples.find((e) => e.id === input.example);
  const mode = config.mode ?? input.mode ?? demo?.mode ?? "interactive";
  const original =
    !config.components &&
    mode === "interactive" &&
    !!captured &&
    demo?.id === "billing";
  if (original && stream) return capturedStream(signal);
  const local = source ?? demo?.source;
  const options = {
    components: config.components,
    mode,
    stream: !!stream,
    signal,
    finalize: original ? capturedProgram : undefined,
  };
  if (local !== undefined || !config.key) {
    return compileStream(
      replay(
        local ?? localAnswer(question, snapshots[0]?.root, mode),
        !!stream,
      ),
      options,
    );
  }
  const { request: modelRequest, chunks } = prepareGeneration(
    { ...config, mode, verbosity: input.verbosity ?? config.verbosity },
    question,
    history.slice(-10),
    snapshots,
    signal,
  );
  return compileStream(chunks, { ...options, modelRequest });
}

export function conversation(
  config: ModelConfig,
  states: Map<string, State>,
): RequestHandler {
  return async (req, res) => {
    const parsed = request.safeParse(req.body);
    if (!parsed.success) return res.status(400).send("无效的对话参数");
    const input: ConversationRequest = {
      ...parsed.data,
      genui_state_snapshots:
        (config.mode ?? parsed.data.mode) === "display"
          ? []
          : latestSnapshot(parsed.data.genui_state_snapshots, (id) =>
              states.get(id),
            ),
    };
    if (input.example && !examples.some((e) => e.id === input.example))
      return res.status(400).send("未知示例");
    if (!input.question && !input.example && input.source === undefined)
      return res.status(400).send("缺少对话内容");
    const abort = new AbortController();
    res.on("close", () => abort.abort());
    res.writeHead(200, streamHeaders);

    const policy =
      input.profile === "standard" && !input.example
        ? {
            ...config,
            components:
              config.components?.filter((n) => isStandard(n)) ?? standardNames,
          }
        : config.components || config.displayTemplate
          ? config
          : { ...config, displayTemplate: "compatibility" as const };
    for await (const block of responseSource(input, policy, abort.signal)) {
      if (abort.signal.aborted) return;
      res.write(block);
    }
    res.end();
  };
}
