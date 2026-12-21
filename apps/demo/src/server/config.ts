import { stateInjection } from "@intelligent-ui/react/server";
import { existsSync } from "node:fs";
import type { ModelConfig } from "@intelligent-ui/react/server";
export function readConfig(env = process.env): ModelConfig {
  const verbosity = env.IUI_PROMPT_VERBOSITY || undefined;
  if (
    verbosity !== undefined &&
    verbosity !== "minimal" &&
    verbosity !== "compact" &&
    verbosity !== "detailed"
  )
    throw Error("IUI_PROMPT_VERBOSITY 必须为 minimal、compact 或 detailed");
  return {
    verbosity,
    stateInjection: stateInjection(env.IUI_STATE_INJECTION),
    key: env.OPENAI_API_KEY ?? "",
    url: env.OPENAI_BASE_URL ?? "https://api.openai.com/v1",
    model: env.OPENAI_MODEL ?? "gpt-4.1-mini",
  };
}
export function loadEnv() {
  if (existsSync(".env")) process.loadEnvFile();
}
