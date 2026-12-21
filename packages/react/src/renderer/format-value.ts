import { str } from "./props";

// Preserve the source precision and spacing. Do not parse localized numbers.
const currency = /^(?:\p{Sc}|[A-Z]{1,3}\$)$/u;
export function formatValue(value: unknown, unit = "") {
  const raw = str(value);
  const symbol = unit.trim();
  if (!raw.trim() || !symbol) return raw;
  if (!currency.test(symbol)) return raw + unit;
  const amount = raw.trim();
  const sign = /^[+\-−]/.test(amount) ? amount[0] : "";
  let magnitude = amount.slice(sign.length).trimStart();
  if (magnitude.startsWith(symbol)) return raw;
  if (magnitude.endsWith(symbol))
    magnitude = magnitude.slice(0, -symbol.length).trimEnd();
  return sign + symbol + magnitude;
}
