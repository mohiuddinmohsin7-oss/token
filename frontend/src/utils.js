export const ENTERPRISE_EASE = [0.16, 1, 0.3, 1];

export const MODEL_LARGE = "openai/gpt-oss-120b";
export const MODEL_SMALL = "openai/gpt-oss-20b";

export function formatUsd(value, precision = 5) {
  const num = Number(value || 0);
  if (num === 0) return "$0.00";
  if (Math.abs(num) >= 1) return `$${num.toFixed(2)}`;
  if (Math.abs(num) >= 0.01) return `$${num.toFixed(4)}`;
  return `$${num.toFixed(precision)}`;
}

export function formatUsdShort(value) {
  const num = Number(value || 0);
  if (num === 0) return "$0.00";
  if (Math.abs(num) >= 0.01) return `$${num.toFixed(2)}`;
  return `$${num.toFixed(4)}`;
}

export function formatTokens(count) {
  return new Intl.NumberFormat("en-US").format(Number(count || 0));
}

export function shortHash(hash, length = 12) {
  if (!hash) return "—";
  return hash.slice(0, length);
}

export function formatTimestamp(ts) {
  if (!ts) return "Just now";
  try {
    const normalized = ts.includes("T") ? ts : `${ts.replace(" ", "T")}Z`;
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return ts;
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  } catch {
    return ts;
  }
}

export function shortModelName(model) {
  if (!model) return "unknown";
  return model.replace(/^openai\//, "");
}

export function safeJsonParse(str, fallback = {}) {
  if (!str) return fallback;
  if (typeof str === "object") return str;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}
