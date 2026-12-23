import {
  displayPresets,
  type DisplayProfile,
  type RenderMode,
} from "@intelligent-ui/react/protocol";
import type { ModelConfig } from "@intelligent-ui/react/server";
import { z } from "zod";

export const profileSchema = z.enum(["basic", "enhanced", "standard"]);

// Prompt previews and live requests must agree, even for restricted hosts.
export function withProfile(
  config: ModelConfig,
  profile?: DisplayProfile,
  mode?: RenderMode,
): ModelConfig {
  if (
    !profile ||
    (profile !== "standard" && (config.mode ?? mode) !== "display")
  )
    return config.components || config.displayTemplate
      ? config
      : { ...config, displayTemplate: "compatibility" };
  const preset = displayPresets[profile];
  return {
    ...config,
    components: preset.components.filter(
      (name) => !config.components || config.components.includes(name),
    ),
    displayTemplate: config.displayTemplate ?? preset.displayTemplate,
  };
}
