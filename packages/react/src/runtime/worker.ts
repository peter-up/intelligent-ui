import { loadWasm } from "./wasm";
import { Engine } from "./engine";
import { diff, controls, type Input, type Frame } from "../protocol";

const ready = loadWasm().then((wasm) => new Engine(wasm));
let previous: Frame | undefined;
const revisions = new Map<number, Map<string, string>>();
self.onmessage = async ({ data }: MessageEvent<Input | { type: "close" }>) => {
  try {
    const engine = await ready;
    if (data.type === "close") {
      engine.close();
      self.close();
      return;
    }
    if (data.type === "event") {
      const now = previous?.revision ?? 0;
      const old = revisions.get(data.revision ?? 0)?.get(data.target);
      if (!old || old !== revisions.get(now)?.get(data.target))
        throw Error("Control is no longer available");
      data.revision = now;
    }
    const next = engine.run(data);
    const delta = diff(previous, next);
    if (data.type !== "event" || !data.target.endsWith(":onClick"))
      delete delta.copy;
    previous = next;
    revisions.set(next.revision, controls(next));
    revisions.delete(next.revision - 32);
    self.postMessage({ ...delta, repairs: engine.repairs });
  } catch (e) {
    self.postMessage({ error: (e as Error).message });
  }
};
