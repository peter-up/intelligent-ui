import "../adapters/shadcn";
// Keep modules that import workers out of the standalone display entry.
// Each tag still needs an explicit display opt-in.
import "./layout";
import "./typography";
import "./controls";
import "./data";
export { catalog } from "./define";
