import { liveReport, pack, replay, publishLocal } from "./archive";
const [mode, arg] = process.argv.slice(2);
if (
  (mode === "replay" || mode === "original") &&
  (!arg || arg === "everyday" || arg === "ui")
)
  replay(
    arg === "ui" || arg === "everyday" ? arg : undefined,
    mode === "original" ? "original" : "release",
  );
else if (mode === "default" && !arg) replay(undefined, "default");
else if (mode === "report" && arg) liveReport(arg);
else if (mode === "snapshot" && arg) pack(arg);
else if (mode === "build") publishLocal("output/benchmark/v1");
else
  throw Error(
    "Use replay or original [ui|everyday], default, build, report or snapshot <id>",
  );
