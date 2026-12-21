import { z } from "zod";
import data from "./fixtures/display-recovered.json";
export const recovered = z
  .array(
    z.object({
      id: z.string(),
      source: z.string(),
      task: z.object({
        title: z.string(),
        rows: z.array(z.tuple([z.string(), z.string()])),
        button: z.string().optional(),
      }),
    }),
  )
  .min(1)
  .parse(data);
