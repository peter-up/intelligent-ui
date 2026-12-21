import { promptFor } from "../packages/react/src/server/prompt";
import { loadEnv, readConfig } from "../apps/demo/src/server/config";
loadEnv();
const args = process.argv.slice(2);
const config = readConfig();
const components = args
  .find((x) => x.startsWith("--components="))
  ?.slice(13)
  .split(",")
  .filter(Boolean);
console.log(
  promptFor({
    ...config,
    components,
    mode: args.includes("--display") ? "display" : "interactive",
    verbosity: args.includes("--minimal")
      ? "minimal"
      : args.includes("--compact")
        ? "compact"
        : args.includes("--detailed")
          ? "detailed"
          : config.verbosity,
  }),
);
