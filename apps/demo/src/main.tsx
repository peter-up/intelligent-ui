import "./styles/index.css";
import { createRoot } from "react-dom/client";
import App from "./app/App";
import { lazy, Suspense, useSyncExternalStore } from "react";
const Playground = lazy(() =>
  import("./app/Playground").then((m) => ({ default: m.Playground })),
);
function watch(fn: () => void) {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
}
function Root() {
  const hash = useSyncExternalStore(watch, () => location.hash);
  const match = hash.match(/^#playground(?:\/([\w-]+))?$/);
  return match ? (
    <Suspense fallback={null}>
      <Playground name={match[1] ?? "rating"} />
    </Suspense>
  ) : (
    <App />
  );
}
createRoot(document.getElementById("root")!).render(<Root />);
