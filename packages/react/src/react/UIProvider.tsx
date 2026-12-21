import {
  createContext,
  useContext,
  useMemo,
  type ComponentType,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import type { ComponentView } from "../components/define";
import type { ViewProps } from "../components/define";
import type { VNode } from "../protocol";
import type { z } from "zod";

export type HostViewProps = ViewProps<
  VNode["props"],
  Record<string, z.ZodType>
> & { DefaultView: ComponentView };
export type HostViews = Readonly<Record<string, ComponentType<HostViewProps>>>;
export type ButtonView = ComponentType<ComponentPropsWithoutRef<"button">>;
interface UIConfig {
  views?: HostViews;
  Button?: ButtonView;
}
const UIContext = createContext<UIConfig>({});

/** Presentation overrides stay local to a React subtree, never in model prompts. */
export function UIProvider({
  views,
  Button,
  children,
}: UIConfig & { children: ReactNode }) {
  const parent = useContext(UIContext);
  const value = useMemo(
    () => ({
      views: views ? { ...parent.views, ...views } : parent.views,
      Button: Button ?? parent.Button,
    }),
    [parent, views, Button],
  );
  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}
export function useHostView(name: string) {
  const { views } = useContext(UIContext);
  return views && Object.hasOwn(views, name) ? views[name] : undefined;
}
export function useButtonView() {
  return useContext(UIContext).Button ?? "button";
}
