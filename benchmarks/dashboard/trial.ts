// Reuse the benchmark renderers. Only accept an index into a shipped batch,
// never source, URLs, scripts or component definitions from the query string.
import { bench } from "../openui/browser";
import type { Batch } from "./shared";
async function render() {
  const args = new URLSearchParams(location.search);
  const size = args.get("batch"),
    id = Number(args.get("id"));
  if (
    !size ||
    !["138", "552", "920", "prompts", "sdk", "sdk-v2", "abc", "mixed"].includes(
      size,
    ) ||
    !args.has("id") ||
    !Number.isInteger(id) ||
    id < 0 ||
    id >=
      (size === "abc"
        ? 552
        : size === "mixed" || size === "sdk" || size === "sdk-v2"
          ? 368
          : size === "prompts"
            ? 920
            : Number(size))
  )
    throw Error();
  const info: Batch = await (await fetch("./data/" + size + ".json")).json();
  const trial = info.trials[id];
  if (trial.index !== id) throw Error();
  const response = await fetch("./data/" + size + "-" + id + ".txt");
  if (!response.ok) throw Error();
  const format =
    size === "abc" ||
    size === "mixed" ||
    size === "sdk" ||
    size === "sdk-v2" ||
    size === "prompts"
      ? "display"
      : trial.format;
  if (
    format !== "display" &&
    format !== "json-render" &&
    format !== "mdocui" &&
    format !== "openui" &&
    format !== "a2ui"
  )
    throw Error();
  await bench.ready;
  bench.load(format, await response.text());
}
render().catch(() => {
  document.getElementById("view")!.textContent = "Preview unavailable.";
});
