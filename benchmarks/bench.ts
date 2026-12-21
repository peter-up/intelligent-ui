import { diff, applyUpdate } from "@intelligent-ui/react/protocol";
import type { Frame } from "@intelligent-ui/react/protocol";
import { getQuickJS } from "quickjs-emscripten";
import { Engine } from "../packages/react/src/runtime/engine";
import { Compiler } from "@intelligent-ui/react/compiler";
import { examples } from "../apps/demo/src/server/examples";
const wasm = await getQuickJS();
const result = [];
for (const x of examples.filter((e) => e.mode !== "display")) {
  const s = x.source;
  const e = new Engine(wasm);
  const compiler = new Compiler();
  const timings: number[] = [];
  let previous: Frame | undefined,
    fullBytes = 0,
    deltaBytes = 0;
  let first = 0,
    skipped = 0;
  const step = 64;
  for (let i = step; i < s.length + step; i += step) {
    const prefix = s.slice(0, i),
      partial = i < s.length;
    const now = performance.now();
    try {
      const p = compiler.push(s.slice(i - step, i), !partial);
      const f = e.run({ type: "install", program: p });
      const update = diff(previous, f);
      previous = applyUpdate(previous, update);
      timings.push(performance.now() - now);
      deltaBytes += Buffer.byteLength(JSON.stringify(update));
      fullBytes += Buffer.byteLength(JSON.stringify(f));
      if (!first && /"on(Change|Click)":"/.test(JSON.stringify(f.tree)))
        first = prefix.length;
    } catch (err) {
      if (!partial) throw err;
      skipped++;
    }
  }
  if (!first) throw Error("No controls: " + x.id);
  timings.sort((a, b) => a - b);
  const ms = (q: number) => +timings[Math.floor(timings.length * q)].toFixed(2);
  result.push({
    id: x.id,
    chars: s.length,
    firstControl: first,
    contexts: e.stats.contexts,
    cacheHits: compiler.stats.cacheHits,
    commits: timings.length,
    skipped,
    deltaPct: +((100 * deltaBytes) / fullBytes).toFixed(1),
    medianMs: ms(0.5),
    p95Ms: ms(0.95),
  });
  e.close();
}
console.table(result);
