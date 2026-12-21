import { viewFor } from "../components/define";
import type { ComponentType, ReactNode } from "react";
import { z } from "zod";
import { defineComponent } from "../components/catalog";
import { useDefinition } from "./useDefinition";
export { defineComponent, useDefinition };
type LegacyEvents = "onClick" | "onPress" | "onChange";
type LegacyProps<P> = {
  props: P;
  children: ReactNode;
  emit: (event: LegacyEvents, value?: string | number | boolean) => void;
};

// Older host-only registrations have no authoring examples and stay private.
export function registerComponent<S extends z.ZodObject>(
  name: string,
  props: S,
  View: ComponentType<LegacyProps<z.output<S>>>,
) {
  const payload = z.union([z.string(), z.number(), z.boolean()]).optional();
  return defineComponent({
    name,
    props,
    internal: true,
    description: "Host extension",
    example: "",
    events: { onClick: payload, onChange: payload, onPress: payload },
    render: ({ props, children, emit }) => (
      <View props={props} emit={emit}>
        {children}
      </View>
    ),
  }).unregister;
}
export function ExtensionView({
  name,
  props,
  children,
  emit,
}: LegacyProps<Record<string, unknown>> & { name: string }) {
  const entry = useDefinition(name);
  if (!entry) return <span>{children ?? "[" + name + "]"}</span>;
  const parsed = entry.props.safeParse(props);
  if (!parsed.success)
    return <span role="alert">{name} has invalid props</span>;
  const View = viewFor(entry);
  if (!View) return <span>{children}</span>;
  return (
    <View
      props={parsed.data}
      bound={() => true}
      text=""
      emit={(key, value) => {
        if (
          (key === "onChange" || key === "onClick" || key === "onPress") &&
          (value === undefined ||
            typeof value === "string" ||
            typeof value === "number" ||
            typeof value === "boolean")
        )
          emit(key as LegacyEvents, value);
      }}
    >
      {children}
    </View>
  );
}
