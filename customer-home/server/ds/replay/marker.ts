import { ReplayMarkerMismatchError } from "./types.js";

const HEX_64_REGEX = /^[0-9a-f]{64}$/;

export interface DecideMarkerInput {
  existingHash: string | null | undefined;
  inboxHash: string;
}

export type DecideMarkerResult =
  | { op: "create" }
  | { op: "already_applied" };

export function decideMarker(input: DecideMarkerInput): DecideMarkerResult {
  const { existingHash, inboxHash } = input;

  if (typeof inboxHash !== "string" || !HEX_64_REGEX.test(inboxHash)) {
    throw new Error(
      `Invalid inboxHash: must be 64-character lowercase hex (got ${String(inboxHash)})`
    );
  }

  if (existingHash === null || existingHash === undefined) {
    return { op: "create" };
  }

  if (existingHash === inboxHash) {
    return { op: "already_applied" };
  }

  throw new ReplayMarkerMismatchError(
    `Marker hash mismatch: existing=${existingHash}, incoming=${inboxHash}`
  );
}
