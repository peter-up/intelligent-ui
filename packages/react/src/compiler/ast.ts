export type Node = {
  kind: string;
  start: number;
  end?: number;
  open: string;
  close: string;
  children: Node[];
  code?: string;
};
export function emit(n: Node): string {
  if (n.code !== undefined) return n.code;
  const js = n.open + n.children.map(emit).join(",") + n.close;
  if (n.end !== undefined) n.code = js;
  return js;
}
export function block(
  kind: string,
  start: number,
  open: string,
  close: string,
): Node {
  return { kind, start, open, close, children: [] };
}
