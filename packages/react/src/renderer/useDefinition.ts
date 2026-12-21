import { useSyncExternalStore } from "react";
import { catalog, subscribe } from "../components/define";
export function useDefinition(name: string) {
  const get = () => catalog.get(name);
  return useSyncExternalStore(subscribe, get, get);
}
