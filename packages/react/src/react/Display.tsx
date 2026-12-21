import type { Repair } from "../normalizer";
import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import type { DisplayActions } from "../display/actions";
import { DisplayParser, type DisplayOptions } from "../display/parse";
import { Renderer } from "../renderer/Renderer";

const noop = () => {};
type Commit = { source: string; policy: string; parser: DisplayParser };
/** Append when a stream grows. Replacement text and policy changes start a new parse. */
export function Display({
  source,
  actions,
  streaming = false,
  fallback,
  components,
  strict = false,
  request,
  onDiagnostics,
  onRepairs,
}: DisplayOptions & {
  source: string;
  actions?: DisplayActions;
  streaming?: boolean;
  fallback?: ReactNode;
  onRepairs?: (repairs: readonly Repair[]) => void;
  onDiagnostics?: (issues: readonly string[]) => void;
}) {
  const committed = useRef<Commit | null>(null);
  const policy = JSON.stringify([components, strict, request]);
  const result = useMemo(() => {
    try {
      const last = committed.current;
      const append =
        last &&
        last.policy === policy &&
        !last.parser.finished &&
        source.startsWith(last.source);
      const parser = append
        ? last.parser.fork()
        : new DisplayParser({ components, strict, request });
      parser.write(append ? source.slice(last.source.length) : source);
      return {
        tree: streaming ? parser.snapshot() : parser.finish(),
        commit: { source, policy, parser },
      };
    } catch (error) {
      return { error: (error as Error).message };
    }
  }, [source, streaming, policy]);
  useLayoutEffect(() => {
    committed.current = result.commit ?? null;
    onRepairs?.(result.commit?.parser.repairs.slice() ?? []);
    if (result.commit?.parser.diagnostics.length)
      onDiagnostics?.([...result.commit.parser.diagnostics]);
  }, [result]);
  if (!result.tree) return fallback ?? <span role="alert">{result.error}</span>;
  return (
    <Renderer
      tree={result.tree}
      send={noop}
      actions={actions}
      components={components}
    />
  );
}
