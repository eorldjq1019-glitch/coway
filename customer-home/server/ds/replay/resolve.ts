import { type InboxReplayPort } from "./types.js";

export interface ResolveBlockedPriorArgs {
  id: string;
  resolution: "resolved" | "superseded";
  actor: string;
  note?: string;
}

export function validateResolveInput(args: ResolveBlockedPriorArgs): {
  id: string;
  resolution: "resolved" | "superseded";
  actor: string;
  note?: string;
} {
  const { id, resolution, actor, note } = args;
  if (typeof id !== "string" || id.trim().length === 0) {
    throw new Error("id must be a non-empty string");
  }
  if (resolution !== "resolved" && resolution !== "superseded") {
    throw new Error(`Invalid resolution: ${resolution}`);
  }
  if (typeof actor !== "string" || actor.trim().length === 0) {
    throw new Error("actor must be non-empty string");
  }
  if (note !== undefined && note !== null) {
    if (typeof note !== "string" || note.length > 500) {
      throw new Error("note must be a string up to 500 characters");
    }
  }
  return {
    id: id.trim(),
    resolution,
    actor: actor.trim(),
    note: note ? note.trim() : undefined,
  };
}

export async function resolveBlockedPrior(
  port: InboxReplayPort,
  args: ResolveBlockedPriorArgs
): Promise<{ released: string[] }> {
  const valid = validateResolveInput(args);
  return port.resolve(valid);
}
