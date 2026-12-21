import { validateModelURL } from "./http";
import {
  events,
  type HistoryEntry,
  type Snapshot,
  type ModelRequest,
} from "../protocol";

import { PublicStreamError } from "./stream";
import { modelMessages, type PromptConfig } from "./prompt";
export type ModelConfig = PromptConfig & {
  url: string;
  key: string;
  model: string;
};
export type Usage = {
  prompt_tokens?: number;
  completion_tokens?: number;
  cached_tokens?: number;
  reasoning_tokens?: number;
  finish_reason?: string;
};
export function prepareGeneration(
  config: ModelConfig,
  question: string,
  history: HistoryEntry[],
  snapshots: Snapshot[],
  signal: AbortSignal,
  usage?: Usage,
) {
  const request: ModelRequest = {
    model: config.model,
    stream: true,
    messages: modelMessages(
      question,
      history,
      snapshots,
      config.stateInjection,
      config.mode,
      config.displayActions,
      config,
    ),
  };
  return { request, chunks: sendRequest(config, request, signal, usage) };
}

export async function* sendRequest(
  config: ModelConfig,
  request: ModelRequest,
  signal: AbortSignal,
  usage?: Usage,
) {
  const response = await fetch(
    validateModelURL(config.url) + "/chat/completions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + config.key,
      },
      redirect: "error",
      body: JSON.stringify(
        usage
          ? { ...request, stream_options: { include_usage: true } }
          : request,
      ),
      signal: AbortSignal.any([signal, AbortSignal.timeout(120000)]),
    },
  );
  if (!response.ok)
    throw new PublicStreamError("Model request failed HTTP " + response.status);
  for await (const item of events(response)) {
    if (item.error)
      throw new PublicStreamError("Model stream returned an error");
    if (usage && item.usage) {
      usage.prompt_tokens = item.usage.prompt_tokens;
      usage.completion_tokens = item.usage.completion_tokens;
      if (item.usage.prompt_tokens_details?.cached_tokens != null)
        usage.cached_tokens = item.usage.prompt_tokens_details.cached_tokens;
      if (item.usage.completion_tokens_details?.reasoning_tokens != null)
        usage.reasoning_tokens =
          item.usage.completion_tokens_details.reasoning_tokens;
    }
    if (usage && item.choices?.[0]?.finish_reason)
      usage.finish_reason = item.choices[0].finish_reason;
    const part = item.choices?.[0]?.delta?.content;
    if (typeof part === "string") yield part;
  }
}
