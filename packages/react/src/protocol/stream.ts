import type { Patch, WireMessage } from "./types";
const reserved = new Set(["__proto__", "constructor", "prototype"]);
function container(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object") throw Error("Missing container");
  return value as Record<string, unknown>;
}
// A delta can contain a batch of relative patches. Never walk inherited properties.
export function applyDelta(root: Record<string, unknown>, patch: Patch) {
  let parent = root;
  const path =
    patch.p
      ?.split("/")
      .slice(1)
      .map((k) => k.replaceAll("~1", "/").replaceAll("~0", "~")) ?? [];
  const key = path.pop();
  for (const k of [...path, ...(key ? [key] : [])])
    if (reserved.has(k)) throw Error("Invalid path");
  for (const k of path) {
    if (!Object.hasOwn(parent, k)) throw Error("Missing path");
    parent = container(parent[k]);
  }
  if (patch.o === "patch") {
    const base = key === undefined ? parent : container(parent[key]);
    for (const item of patch.v as Patch[]) applyDelta(base, item);
  } else if (key === undefined) {
    for (const [field, value] of Object.entries(container(patch.v))) {
      if (reserved.has(field)) throw Error("Invalid path");
      root[field] = value;
    }
  } else if (patch.o === "remove") {
    if (Array.isArray(parent)) parent.splice(+key, 1);
    else delete parent[key];
  } else if (patch.o === "append") {
    const current = parent[key];
    if (Array.isArray(current)) parent[key] = current.concat(patch.v);
    else if (typeof current === "object" && current)
      parent[key] = { ...current, ...container(patch.v) };
    else if (typeof current === "string" && typeof patch.v === "string")
      parent[key] = current + patch.v;
    else throw Error("Invalid append value");
  } else if (patch.o === "add" && Array.isArray(parent))
    parent.splice(key === "-" ? parent.length : +key, 0, patch.v);
  else parent[key] = patch.v;
}
export async function* events(response: Response) {
  if (!response.ok || !response.body)
    throw Error((await response.text()).slice(0, 300) || response.statusText);
  let pending = "";
  for await (const bytes of response.body.pipeThrough(
    new TextDecoderStream(),
  )) {
    pending += bytes;
    const lines = pending.split(/\r?\n\r?\n/);
    pending = lines.pop()!;
    for (const block of lines) {
      const data = block
        .split(/\r?\n/)
        .filter((l) => l.startsWith("data:"))
        .map((l) => l.slice(5).trimStart())
        .join("\n");
      if (data === "[DONE]") return;
      if (data) yield JSON.parse(data);
    }
  }
}

// The stream elides an unchanged operation and pointer between delta records.
export async function* messages(response: Response) {
  const root: { message?: WireMessage & { error?: string } } = {};
  let op: Patch["o"] = "add",
    path = "";
  for await (const event of events(response)) {
    if (!Object.hasOwn(event, "v")) continue;
    op = event.o ?? op;
    path = event.p ?? path;
    applyDelta(root, { o: op, p: path, v: event.v });
    if (root.message) yield root.message;
  }
}
