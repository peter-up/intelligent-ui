// JSX inside an interactive expression needs a browser-compatible transform.
// This returns source for the QuickJS worker, never a host-side function.
import { transform } from "sucrase";
export function transformSync(input: string) {
  return transform(input, {
    transforms: ["jsx"],
    jsxPragma: "__dil.jsx",
    jsxFragmentPragma: "__dil.Fragment",
    production: true,
  });
}
