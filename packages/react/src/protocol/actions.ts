import { z } from "zod";

export interface ActionContract {
  description: string;
  schema: z.ZodType;
}
export type Binding = { prepare: (value: unknown) => (() => void) | undefined };
export function defineAction<S extends z.ZodType>(
  description: string,
  schema: S,
) {
  if (!description.trim()) throw Error("An action requires a description");
  return {
    description,
    schema,
    handle(fn: (input: z.output<S>) => void): Binding {
      return {
        prepare(value) {
          const parsed = schema.safeParse(value);
          if (!parsed.success) return;
          return () => fn(parsed.data);
        },
      };
    },
  };
}
export const demoActions = {
  suggest: defineAction(
    "Fill the input with value and wait for the user to send it",
    z.string().trim().min(1).max(2000),
  ),
  copy: defineAction(
    "Copy value after asking the user for confirmation",
    z.string().min(1).max(4096),
  ),
};
export type DisplayActions = Readonly<
  Record<string, ((value: string) => void) | Binding>
>;
