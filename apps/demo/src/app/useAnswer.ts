import { useEffect, useMemo, useState } from "react";
import { useUIStream } from "@intelligent-ui/react";
import {
  askCopy,
  audit,
} from "../../../../packages/react/src/renderer/permissions";
import { requestFor, transmit, viewState } from "./api";
import { save, toast } from "./storage";
import type { Turn, Inspect } from "./threads";

export async function handleCopy(text: string) {
  if (!askCopy(text)) return;
  try {
    await navigator.clipboard.writeText(text);
    audit("clipboard", "Completed");
    toast("已复制");
  } catch {
    audit("clipboard", "Failed");
    toast("浏览器未允许复制");
  }
}

export function useAnswer(
  turn: Turn,
  history: Turn[],
  complete: (t: Turn, source: string) => void,
  stopRef: React.RefObject<() => void>,
) {
  const [version, restart] = useState({
    run: 0,
    slow: !!turn.stream,
    captured: turn.captured,
  });
  const sessionId = turn.id + "/" + version.run;
  const state = useMemo(
    () => (turn.mode === "display" ? undefined : viewState(turn.id)),
    [turn.id, turn.mode, version.run],
  );
  const ui = useUIStream(sessionId, {
    request: turn.question,
    mode: turn.mode ?? "interactive",
    connect: (signal) =>
      transmit("/conversation", requestFor(turn, history, version), signal),
    initialState: state?.initial,
    onState: state?.update,
    onCopyRequest: handleCopy,
    onFinish({ source, modelRequest }) {
      if (turn.example && source) save(turn.id + "-source", source);
      if (turn.stream)
        complete({ ...turn, modelRequest: modelRequest ?? null }, source);
    },
  });
  useEffect(() => () => state?.close(), [state]);
  useEffect(() => {
    if (!turn.stream) return;
    stopRef.current = ui.stop;
    return () => {
      if (stopRef.current === ui.stop) stopRef.current = () => {};
    };
  }, [turn.stream, stopRef, ui.stop]);
  const inspection: Inspect = {
    turn: ui.modelRequest ? { ...turn, modelRequest: ui.modelRequest } : turn,
    source: ui.source,
    p: ui.program,
    state: ui.frame?.state,
    diagnostics: ui.diagnostics,
    repairs: ui.repairs,
    metrics: ui.metrics,
  };
  function replay(slow: boolean, captured = version.captured) {
    if (!slow && state) save(turn.id, {});
    restart({ run: version.run + 1, slow, captured });
  }
  return { ...ui, inspection, replay, version };
}
