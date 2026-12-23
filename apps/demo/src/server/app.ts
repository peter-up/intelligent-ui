import { localOnly, apiHeaders, apiError } from "./middleware";
import { profileSchema, withProfile } from "./profile";
import { promptFor } from "@intelligent-ui/react/server";
import express from "express";
import { z } from "zod";
import { imageQuery, lookupImage } from "./images";
import { conversation } from "./conversation";
import type { ModelConfig } from "@intelligent-ui/react/server";
import { promptLevels, type State } from "@intelligent-ui/react/protocol";

const viewUpdate = z.object({
  updates: z.array(
    z.object({ scope: z.string(), state: z.record(z.string(), z.unknown()) }),
  ),
});

export function createApp(config: ModelConfig) {
  const app = express();
  app.disable("x-powered-by");
  app.use(localOnly);
  app.use("/api", apiHeaders, express.json({ limit: "512kb" }));
  const states = new Map<string, State>();
  app.get("/api/prompt", (req, res) => {
    const level = z
      .enum(promptLevels)
      .optional()
      .safeParse(req.query.verbosity);
    if (!level.success)
      return res.status(400).json({ error: "无效的 Prompt 详略级别" });
    const profile = profileSchema.optional().safeParse(req.query.profile);
    if (!profile.success)
      return res.status(400).json({ error: "无效的组件目录" });
    const mode =
      config.mode ?? (req.query.mode === "display" ? "display" : "interactive");
    res.set("Cache-Control", "no-store").json({
      system: promptFor({
        ...withProfile(config, profile.data, mode),
        mode,
        verbosity: level.data ?? config.verbosity,
      }),
    });
  });
  app.get("/api/config", (_, res) =>
    res.json({ model: config.key ? config.model : null }),
  );
  app.post("/api/message/:id/dil/view_state", (req, res) => {
    const update = viewUpdate.safeParse(req.body);
    if (!update.success) return res.sendStatus(400);
    const s = update.data.updates.find((u) => u.scope === "root")?.state;
    if (!s || typeof s !== "object" || JSON.stringify(s).length > 64000)
      return res.sendStatus(400);
    states.set(req.params.id, s);
    if (states.size > 300) states.delete(states.keys().next().value!);
    res.json({ ok: true });
  });
  app.post("/api/images", async (req, res) => {
    const input = imageQuery.safeParse(req.body);
    if (!input.success) return res.sendStatus(400);
    const { query, online } = input.data;
    const abort = new AbortController();
    res.on("close", () => abort.abort());
    try {
      const asset = await lookupImage(query, online, abort.signal);
      res.json({ query, status: asset ? "ready" : "empty", asset });
    } catch {
      if (!abort.signal.aborted) res.json({ query, status: "error" });
    }
  });
  app.post("/api/conversation", conversation(config, states));
  app.use("/api", apiError);
  return app;
}
