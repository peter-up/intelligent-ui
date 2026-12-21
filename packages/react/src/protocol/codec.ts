import { z } from "zod";
import type { Child, Frame, Update } from "./types";

const object = z.record(z.string(), z.json());
const events = z.record(z.string(), z.string());
const index = z.number().int().nonnegative();
const path = z.array(index).max(75);
const child: z.ZodType<Child> = z.lazy(() =>
  z.union([
    z.string(),
    z.strictObject({
      type: z.string().min(1),
      props: object,
      events,
      children: z.array(child).max(4500),
    }),
  ]),
);
const edit = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("append"),
    path,
    items: z.array(child).max(4500),
  }),
  z.strictObject({ kind: z.literal("set"), path: path.min(1), value: child }),
  z.strictObject({
    kind: z.literal("props"),
    path: path.min(1),
    props: object,
    events,
  }),
  z.strictObject({
    kind: z.literal("order"),
    path,
    items: z
      .array(z.union([index, z.strictObject({ insert: child })]))
      .max(4500),
  }),
]);
const revision = index.min(1),
  copy = z.string().max(4096).optional();
const frame = z.strictObject({
  tree: z.array(child).max(4500),
  state: object,
  revision,
  copy,
});
const update = z
  .strictObject({
    base: index,
    revision,
    edits: z.array(edit).max(14000),
    state: object.optional(),
    copy,
  })
  .refine((x) => x.revision === x.base + 1);
export type UIRecord =
  | { version: 1; kind: "frame"; data: Frame }
  | { version: 1; kind: "update"; data: Update };
const wire = z.discriminatedUnion("kind", [
  z.strictObject({
    version: z.literal(1),
    kind: z.literal("frame"),
    data: frame,
  }),
  z.strictObject({
    version: z.literal(1),
    kind: z.literal("update"),
    data: update,
  }),
]);
// Wire data is for replay between trusted hosts. Validate before applying a patch.
// Keep this independent of any component catalog or browser runtime.
export function encodeUI(data: Frame | Update) {
  checkKeys({ data });
  const record = wire.parse({
    version: 1,
    kind: "tree" in data ? "frame" : "update",
    data,
  });
  const source = JSON.stringify(record);
  if (source.length > 4000000) throw Error("UI record exceeds the size limit");
  return source;
}
export function decodeUI(source: string): UIRecord {
  if (source.length > 4000000) throw Error("UI record exceeds the size limit");
  const raw = JSON.parse(source);
  checkKeys(raw);
  return wire.parse(raw);
}
function checkKeys(raw: unknown) {
  const queue: [unknown, number][] = [[raw, 0]];
  while (queue.length) {
    const [value, depth] = queue.pop()!;
    if (depth > 240) throw Error("UI record nesting is too deep");
    if (value && typeof value === "object") {
      for (const [key, entry] of Object.entries(value)) {
        if (key === "__proto__" || key === "constructor" || key === "prototype")
          throw Error("UI record contains a reserved field");
        queue.push([entry, depth + 1]);
      }
    }
  }
}
