import { useSyncExternalStore } from "react";
export const capabilities = {
  html: "Run HTML scripts",
  images: "Search for images online",
  clipboard: "Write to the clipboard",
};
type Capability = keyof typeof capabilities;
type Audit = {
  at: string;
  capability: Capability;
  result: "Allowed" | "Denied" | "Completed" | "Failed" | "Stopped";
};
const listeners = new Set<() => void>();
let records: Audit[] = [];
let blocked = new Set<Capability>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export function audit(capability: Capability, result: Audit["result"]) {
  records = [
    { at: new Date().toLocaleTimeString(), capability, result },
    ...records,
  ].slice(0, 100);
  listeners.forEach((f) => f());
}
export function authorize(capability: Capability, allowed: boolean) {
  const ok = allowed && !blocked.has(capability);
  audit(capability, ok ? "Allowed" : "Denied");
  return ok;
}
export function useBlocked(cap: Capability) {
  return useSyncExternalStore(subscribe, () => blocked.has(cap));
}
export function Permissions() {
  const rows = useSyncExternalStore(subscribe, () => records);
  return (
    <section className="permissions">
      <strong>Permissions and activity</strong>
      <small>
        Approve each run separately. Turn a permission off to block further
        requests on this page.
      </small>
      {Object.entries(capabilities).map(([key, title]) => (
        <label className="choice" key={key}>
          <input
            type="checkbox"
            checked={!blocked.has(key as Capability)}
            onChange={(ev) => {
              const cap = key as Capability;
              if (ev.target.checked) blocked.delete(cap);
              else blocked.add(cap);
              audit(cap, ev.target.checked ? "Allowed" : "Stopped");
            }}
          />
          {title}
        </label>
      ))}
      {rows.slice(0, 10).map((r, i) => (
        <small key={i}>
          {r.at}　{capabilities[r.capability]}　{r.result}
        </small>
      ))}
    </section>
  );
}

export function askCopy(value: string) {
  if (blocked.has("clipboard")) return authorize("clipboard", false);
  return authorize(
    "clipboard",
    window.confirm(
      "Allow this response to copy the following text to your clipboard?\n" +
        value,
    ),
  );
}
