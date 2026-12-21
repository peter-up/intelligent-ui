import { standardContracts } from "@intelligent-ui/react/protocol";

export const samples: Record<string, string> = Object.fromEntries(
  standardContracts.map(({ name, example }) => [
    name,
    example.replaceAll("><", ">\n<"),
  ]),
);
