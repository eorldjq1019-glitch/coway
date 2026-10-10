export const RELOGIN_SETTLE_MS = 2000;

export function isUnauthed(status, bodyText) {
  if (Number(status) === 401) return true;
  if (typeof bodyText === "string" && bodyText.includes("Please login")) return true;
  return false;
}
