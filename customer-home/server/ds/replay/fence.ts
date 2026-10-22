import { ReplayFencedError } from "./types.js";

export interface DecideFenceInput {
  stored: unknown;
  mine: number;
}

export type DecideFenceResult =
  | { ok: true; update: true; gen: number }
  | { ok: true; update: false; gen: number };

export function decideFence(input: DecideFenceInput): DecideFenceResult {
  const { stored, mine } = input;

  if (
    typeof mine !== "number" ||
    !Number.isInteger(mine) ||
    Number.isNaN(mine) ||
    mine <= 0
  ) {
    throw new Error(`Invalid mine gen: must be positive integer (got ${mine})`);
  }

  let storedVal = 0;
  if (stored === null || stored === undefined) {
    storedVal = 0;
  } else if (
    typeof stored === "number" &&
    Number.isInteger(stored) &&
    !Number.isNaN(stored) &&
    stored >= 0
  ) {
    storedVal = stored;
  } else {
    throw new ReplayFencedError(
      `FENCE_INVALID: stored fence gen is invalid (${JSON.stringify(stored)})`
    );
  }

  if (storedVal < mine) {
    return { ok: true, update: true, gen: mine };
  }

  if (storedVal === mine) {
    return { ok: true, update: false, gen: mine };
  }

  throw new ReplayFencedError(
    `FENCE_STALE: stored gen ${storedVal} > mine gen ${mine}`
  );
}
