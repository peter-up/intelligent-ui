import "./layout";
import "./typography";
import "./controls";
import "./data";
import "./media";
import "./custom";
export * from "./define";
export { commonProps } from "./schemas";

export * from "./standard";
import { publicComponents } from "./define";
const builtins = new Set(publicComponents().map((entry) => entry.name));
export const isBuiltin = (name: string) => builtins.has(name);
