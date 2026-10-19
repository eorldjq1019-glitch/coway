export function shouldStamp({ exitCode, fileMtimeMs, runStartedMs, factsStartedAt }) {
  if (exitCode !== 0) return false;
  if (typeof fileMtimeMs !== "number" || typeof runStartedMs !== "number") return false;
  if (fileMtimeMs < runStartedMs) return false;
  if (!factsStartedAt) return false;
  const startedMs = typeof factsStartedAt === "number" ? factsStartedAt : Date.parse(factsStartedAt);
  if (Number.isNaN(startedMs)) return false;
  if (startedMs < runStartedMs) return false;
  return true;
}
