import { createContext, useContext } from "react";
import type { DisplayActions } from "../protocol/actions";
export * from "../protocol/actions";
export const ActionContext = createContext<DisplayActions | undefined>(
  undefined,
);
export function prepareAction(
  actions: DisplayActions | undefined,
  name: string | undefined,
  value: unknown,
  structured = false,
) {
  if (!name || !actions || !Object.hasOwn(actions, name)) return;
  const action = actions[name];
  if (typeof action === "function") {
    if (structured || typeof value !== "string") return;
    return () => action(value);
  }
  return action?.prepare(value);
}
export function useDisplayAction(
  name: string | undefined,
  value: unknown,
  structured: boolean,
) {
  return prepareAction(useContext(ActionContext), name, value, structured);
}
