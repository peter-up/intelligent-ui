import { createRoot } from "react-dom/client";
import { Renderer, useUIStream } from "@intelligent-ui/react";
import "@intelligent-ui/react/styles.css";
import source from "./coffee.dil?raw";

function CoffeePlanner() {
  const { frame, send, busy, error } = useUIStream("coffee", {
    connect: (signal) =>
      fetch("/api/conversation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source, stream: true }),
        signal,
      }),
  });
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {frame && <Renderer tree={frame.tree} send={send} />}
      {busy && <small role="status">Streaming…</small>}
    </>
  );
}

createRoot(document.getElementById("example")!).render(<CoffeePlanner />);
