import { displayLabel } from "./label";
import {
  createContext,
  useContext,
  useId,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import type { Child, VNode } from "../../protocol/types";
import type { ViewProps } from "../../components/define";
import type { Events } from "../../protocol/catalog/define";
import { Button } from "./ui/button";
import { useButtonView } from "../../react/UIProvider";
import { str } from "../../renderer/props";

export type Props = Record<string, unknown>;
export type StandardProps = ViewProps<Props, Events> & { name: string };
export type UIAction = {
  component: string;
  type: "change" | "click" | "submit";
  name: string;
  value: unknown;
};
export interface HostOptions {
  /** Use literal for plain labels that intentionally show entity syntax. */
  labelEncoding?: "entities" | "literal";
  locale?: "zh" | "en";
  onAction?: (action: UIAction) => void;
  resolveImage?: (src: string) => string | undefined;
}
export const Host = createContext<HostOptions>({});
export function ShadcnProvider({
  children,
  ...options
}: HostOptions & { children: ReactNode }) {
  return <Host.Provider value={options}>{children}</Host.Provider>;
}
export function useLabelText() {
  return useContext(Host).labelEncoding === "literal" ? str : displayLabel;
}
export function useEnglish() {
  return useContext(Host).locale !== "zh";
}
export function useAction(v: StandardProps) {
  const { onAction } = useContext(Host);
  return (type: UIAction["type"], value: unknown) => {
    const event =
      type === "click"
        ? "onClick"
        : type === "submit"
          ? "onSubmit"
          : "onChange";
    if (v.bound(event)) v.emit(event, type === "click" ? undefined : value);
    else
      onAction?.({
        component: v.name,
        type,
        name: str(
          v.props.name ?? v.props.label ?? v.props.text ?? v.props.triggerLabel,
        ),
        value,
      });
  };
}
export const array = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const words = (v: unknown) => array(v).map(str);
export const parts = (nodes: readonly Child[] = []): VNode[] =>
  nodes.filter((n): n is VNode => typeof n !== "string");
// Native integrations can supply the original parts without a React renderer.
export function slot(v: StandardProps, name: string) {
  return v.slots?.[name] ?? parts(v.parts);
}
export function useField<T>(v: StandardProps, initial: T) {
  const [value, set] = useState(initial);
  const action = useAction(v);
  const key = JSON.stringify(v.props.value);
  useEffect(() => {
    if (v.props.value !== undefined) set(initial);
  }, [key]);
  const change = (next: T) => {
    set(next);
    action("change", next);
  };
  return [value, change] as const;
}
export const FormContext = createContext(false);
export const LabelContext = createContext<string | undefined>(undefined);
export function useFieldId() {
  const id = useId();
  return useContext(LabelContext) ?? id;
}
export function ActionButton(v: StandardProps) {
  const labelText = useLabelText();
  const { props: p } = v;
  const Custom = useButtonView();
  const action = useAction(v);
  const inForm = useContext(FormContext);
  const label = str(p.label ?? p.text ?? p.actionLabel);
  const variant =
    p.type === "destructive"
      ? "destructive"
      : p.variant === "secondary"
        ? "secondary"
        : p.variant === "tertiary"
          ? "ghost"
          : v.name === "FollowUpItem"
            ? "outline"
            : "default";
  const size =
    p.size === "small"
      ? "sm"
      : p.size === "extra-small"
        ? "xs"
        : p.size === "large"
          ? "lg"
          : "default";
  const onClick = () => action("click", p.action ?? label);
  const type = inForm && variant === "default" ? "submit" : "button";
  return Custom === "button" ? (
    <Button
      type={type}
      disabled={!label}
      onClick={onClick}
      size={size}
      variant={variant}
    >
      {labelText(label)}
    </Button>
  ) : (
    <Custom type={type} onClick={onClick} disabled={!label}>
      {labelText(label)}
    </Custom>
  );
}
