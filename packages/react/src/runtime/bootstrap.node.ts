import { readFileSync } from "node:fs";
export default readFileSync(
  new URL("./guest/session.js", import.meta.url),
  "utf8",
);
