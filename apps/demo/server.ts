import express from "express";
import { createApp } from "./src/server/app";
import { loadEnv, readConfig } from "./src/server/config";
loadEnv();
const app = createApp(readConfig());
if (process.argv.includes("--production")) app.use(express.static("dist"));
else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
const server = app.listen(Number(process.env.PORT ?? 5173), "127.0.0.1", () => {
  const address = server.address();
  if (address && typeof address === "object")
    console.log("http://127.0.0.1:" + address.port);
});
