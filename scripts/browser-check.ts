import { once } from "node:events";
import assert from "node:assert/strict";
import express from "express";
import { createApp } from "../apps/demo/src/server/app";

// Local production smoke test, isolated from .env, real credentials and the dev port.
const app = createApp({ key: "", model: "offline", url: "" });
app.use(express.static("dist"));
const server = app.listen(0, "127.0.0.1");
try {
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  process.env.UI_URL = "http://127.0.0.1:" + address.port;
  process.env.IUI_TEST_IMAGES = "0";
  await import("../tests/browser");
} finally {
  server.close();
  server.closeAllConnections();
}
await import("../tests/prompt-browser");
