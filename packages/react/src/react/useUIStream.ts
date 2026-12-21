import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  createUISession,
  emptyResult,
  type SessionOptions,
  type UIEvent,
} from "../runtime/session";

/** One stream per session ID. Display streams never start a worker. */
export function useUIStream(sessionId: string, options: SessionOptions) {
  const [result, setResult] = useState(() => emptyResult(options.mode));
  const current = useRef(options);
  const displayed = useRef<number | undefined>(undefined);
  const session = useRef<ReturnType<typeof createUISession> | null>(null);
  useLayoutEffect(() => {
    current.current = options;
    displayed.current = result.frame?.revision;
  });
  const mode = options.mode;
  const policy = JSON.stringify([options.components, options.request]);
  useEffect(() => {
    setResult(emptyResult(mode));
    const active = createUISession(
      {
        mode,
        components: current.current.components,
        request: current.current.request,
        onUpdate: (delta) => current.current.onUpdate?.(delta),
        connect: current.current.connect,
        initialState: current.current.initialState,
        onCopyRequest: (text) => current.current.onCopyRequest?.(text),
        onState: (state) => current.current.onState?.(state),
        onFinish: (answer) => current.current.onFinish?.(answer),
      },
      setResult,
    );
    session.current = active;
    return () => {
      active.close();
      session.current = null;
    };
  }, [sessionId, mode, policy]);
  const send = useCallback(
    (event: UIEvent) =>
      session.current?.send({ ...event, revision: displayed.current }),
    [],
  );
  const stop = useCallback(() => session.current?.stop(), []);
  return { ...result, send, stop };
}
