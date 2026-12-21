import { standardContracts } from "@intelligent-ui/react/protocol";
import {
  reference,
  signature,
  promptSignature,
} from "../packages/react/src/protocol/catalog/reference";

// Restore just the old field spellings to check every other byte against
// historical experiments, including optional flags, examples and order.
export function priorTypes(text: string) {
  return text
    .split("\n")
    .map((line) => {
      const entry = standardContracts.find((e) =>
        line.startsWith(e.name + "("),
      );
      if (!entry) return line;
      for (const f of reference(entry).fields) {
        if (f.promptType)
          line = line.replace(
            promptSignature(f),
            signature(f).replace("Array<unknown>", "array"),
          );
      }
      return line;
    })
    .join("\n");
}
