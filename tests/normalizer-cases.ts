import { readFileSync } from "node:fs";
import manifest from "./fixtures/openui/manifest.json";
export const normalizationCases = manifest.map((r) => ({
  ...r,
  source: readFileSync(
    new URL(
      "./fixtures/openui/" + r.index + "-" + r.brief + ".dil",
      import.meta.url,
    ),
    "utf8",
  ),
}));
