import type { ComponentType, ReactNode } from "react";
import type { z } from "zod";
import {
  defineComponent as declareComponent,
  catalog,
  type Events,
  type ComponentEntry,
  type ContractConfig,
} from "../protocol/catalog/define";
export * from "../protocol/catalog/define";
type Emit<E extends Events> = <K extends keyof E & string>(
  name: K,
  ...args: undefined extends z.input<E[K]>
    ? [value?: z.input<E[K]>]
    : [value: z.input<E[K]>]
) => void;
export interface ViewProps<P, E extends Events> {
  props: P;
  children: ReactNode;
  /** Validated data and named child groups, in source order. */
  renderSlot?: (name: string) => ReactNode;
  slots?: import("../protocol").ChildSlots;
  parts?: readonly import("../protocol/types").Child[];
  text: string;
  emit: Emit<E>;
  bound: (event: keyof E & string) => boolean;
}

export type ComponentConfig<
  S extends z.ZodObject,
  E extends Events,
> = ContractConfig<S, E> & { render: ComponentType<ViewProps<z.output<S>, E>> };
export type ComponentView = ComponentType<
  ViewProps<Record<string, unknown>, Events>
>;
const views = new WeakMap<ComponentEntry, ComponentView>();
export function viewFor(entry: ComponentEntry) {
  return views.get(entry);
}
export function registerView<S extends z.ZodObject, E extends Events>(
  contract: { name: string; props: S; events: E },
  render: ComponentType<ViewProps<z.output<S>, E>>,
) {
  const entry = catalog.get(contract.name);
  if (!entry || entry.props !== contract.props)
    throw Error("Unregistered component " + contract.name);
  views.set(entry, render as unknown as ComponentView);
}
export function defineComponent<S extends z.ZodObject, E extends Events = {}>(
  config: ComponentConfig<S, E>,
) {
  const { render, ...spec } = config;
  const contract = declareComponent<S, E>(spec);
  registerView(contract, render);
  return { ...contract, render };
}
