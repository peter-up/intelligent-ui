import { promptLevels } from "@intelligent-ui/react/protocol";
export const preferredProfile = () =>
  load<string>("catalog-profile", "") === "standard"
    ? ("standard" as const)
    : undefined;
export function promptPreference() {
  const saved = load<unknown>("prompt-verbosity", "");
  return promptLevels.find((level) => level === saved);
}
export const load = <T>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem("iui:" + key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
};
export function save(key: string, data: unknown) {
  try {
    localStorage.setItem("iui:" + key, JSON.stringify(data));
  } catch {
    toast("本地存储空间不足");
  }
}
export function toast(text: string) {
  window.dispatchEvent(new CustomEvent("notice", { detail: text }));
}
export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast("已复制");
  } catch {
    toast("浏览器未允许复制");
  }
}
