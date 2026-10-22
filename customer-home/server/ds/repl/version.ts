export interface DsVersion {
  n: number;
  us: number;
}

export type ApplyAction = "apply" | "stale" | "duplicate" | "tie";

export type ReplResultCode =
  | "applied_live"
  | "applied_delete"
  | "stale"
  | "duplicate"
  | "tie"
  | "echo_match"
  | "echo_mismatch"
  | "excluded"
  | "ignored_path"
  | "unknown_collection";

export interface VersionDocRef {
  version: DsVersion;
  exists: boolean;
  hash: string;
}

const MAX_SAFE_US = 2 ** 53 - 1;

export function parseVersion(raw: unknown): DsVersion {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    const match = /^\(\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(trimmed);
    if (match && match[1] && match[2]) {
      const nNum = Number(match[1]);
      const usNum = Number(match[2]);
      if (Number.isSafeInteger(nNum) && Number.isSafeInteger(usNum) && usNum <= MAX_SAFE_US) {
        return { n: nNum, us: usNum };
      }
    }
    throw new RangeError(`Invalid composite version string: ${raw}`);
  }

  if (raw && typeof raw === "object") {
    const r = raw as { n?: unknown; us?: unknown };
    const nVal = r.n;
    if (typeof nVal !== "number" || !Number.isFinite(nVal) || !Number.isInteger(nVal) || nVal < 0) {
      throw new RangeError(`Invalid n: ${String(nVal)}`);
    }

    let usNum: number;
    const usVal = r.us;
    if (typeof usVal === "string") {
      if (!/^\d+$/.test(usVal)) {
        throw new RangeError(`Invalid us string: ${usVal}`);
      }
      usNum = Number(usVal);
    } else if (typeof usVal === "bigint") {
      if (usVal < BigInt(0) || usVal > BigInt(MAX_SAFE_US)) {
        throw new RangeError(`us bigint out of safe range: ${usVal.toString()}`);
      }
      usNum = Number(usVal);
    } else if (typeof usVal === "number") {
      usNum = usVal;
    } else {
      throw new RangeError(`Invalid us type: ${typeof usVal}`);
    }

    if (!Number.isFinite(usNum) || !Number.isInteger(usNum) || usNum < 0 || usNum > MAX_SAFE_US) {
      throw new RangeError(`Invalid us integer: ${usNum}`);
    }

    return { n: nVal, us: usNum };
  }

  throw new RangeError(`Invalid version input: ${String(raw)}`);
}

export function compareVersions(a: DsVersion, b: DsVersion): number {
  if (a.n > b.n) return 1;
  if (a.n < b.n) return -1;
  if (a.us > b.us) return 1;
  if (a.us < b.us) return -1;
  return 0;
}

export function decideApply(args: {
  existing: VersionDocRef | null;
  incoming: VersionDocRef;
}): ApplyAction {
  const { existing, incoming } = args;
  if (!existing || (existing.version.n === 0 && existing.version.us === 0)) {
    return "apply";
  }

  const cmp = compareVersions(incoming.version, existing.version);
  if (cmp > 0) return "apply";
  if (cmp < 0) return "stale";

  if (existing.exists !== incoming.exists) {
    return "tie";
  }
  if (!existing.exists && !incoming.exists) {
    return "duplicate";
  }
  if (existing.hash === incoming.hash) {
    return "duplicate";
  }
  return "tie";
}
