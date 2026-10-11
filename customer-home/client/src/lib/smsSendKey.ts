export type SmsSendOutcome =
  | { kind: "result"; status: string }
  | { kind: "error"; code?: string };

export function nextKeyAfter(outcome: SmsSendOutcome): "keep" | "clear" {
  if (outcome.kind === "result") {
    if (outcome.status === "sending") {
      return "keep";
    }
    return "clear";
  }

  const deterministicErrors = new Set([
    "FORBIDDEN",
    "PRECONDITION_FAILED",
    "BAD_REQUEST",
    "NOT_FOUND",
  ]);

  if (outcome.code && deterministicErrors.has(outcome.code)) {
    return "clear";
  }

  return "keep";
}
