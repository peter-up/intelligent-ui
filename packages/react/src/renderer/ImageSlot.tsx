import { useEffect, useState } from "react";
import type { Asset } from "../protocol";
import { audit, authorize, useBlocked } from "./permissions";

type Patch = {
  query: string;
  status: "loading" | "empty" | "error" | "ready";
  asset?: Asset;
};
const inFlight = new Map<
  string,
  { promise: Promise<Patch>; ctrl: AbortController; refs: number }
>();
function subscribe(
  query: string,
  online: boolean,
  apply: (patch: Patch) => void,
) {
  const key = JSON.stringify([query, online]);
  let task = inFlight.get(key);
  if (!task) {
    const ctrl = new AbortController();
    const promise = fetch("/api/images", {
      method: "POST",
      body: JSON.stringify({ query, online }),
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json" },
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        return (await r.json()) as Patch;
      })
      .catch(() => ({ query, status: "error" }) as Patch);
    task = { promise, ctrl, refs: 0 };
    inFlight.set(key, task);
  }
  let live = true;
  task.refs++;
  task.promise.then((p) => {
    if (live && p.query === query) apply(p);
  });
  return () => {
    live = false;
    if (!--task.refs) {
      task.ctrl.abort();
      inFlight.delete(key);
    }
  };
}
export function ImageSlot({ query, alt }: { query: string; alt: string }) {
  const [online, enable] = useState(false),
    [retry, refresh] = useState(0);
  const [patch, change] = useState<Patch>({ query, status: "loading" });
  const blocked = useBlocked("images");
  useEffect(() => {
    if (blocked && online) {
      enable(false);
      return;
    }
    change({ query, status: "loading" });
    return subscribe(query, online, (p) => {
      change(p);
      if (online)
        audit("images", p.status === "error" ? "Failed" : "Completed");
    });
  }, [query, online, blocked, retry]);
  const { asset, status } = patch;
  if (asset && status === "ready" && (!online || !blocked))
    return (
      <figure className="asset">
        <img
          referrerPolicy="no-referrer"
          src={asset.src}
          alt={alt || asset.title}
          onError={() => change({ query, status: "error" })}
        />
        <figcaption>
          {alt || asset.title}{" "}
          {asset.credit && (
            <a href={asset.credit} target="_blank" rel="noreferrer">
              Wikimedia Commons · Source and license
            </a>
          )}
        </figcaption>
      </figure>
    );
  return (
    <div className="asset empty-asset" role="status">
      {status === "loading" ? (
        <span>Searching for “{query}”…</span>
      ) : (
        <>
          <span>
            {status === "error"
              ? "Image temporarily unavailable"
              : online
                ? "No image found"
                : "No match in the local gallery"}{" "}
            · {query}
          </span>
          <button
            disabled={blocked}
            onClick={() => {
              if (authorize("images", true)) {
                enable(true);
                refresh((n) => n + 1);
              }
            }}
          >
            {blocked
              ? "Online image search is disabled"
              : online
                ? "Retry"
                : "Allow this search on Wikimedia"}
          </button>
        </>
      )}
    </div>
  );
}
