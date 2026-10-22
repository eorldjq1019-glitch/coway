import { splitPath } from "./mapper.js";
import { toReadResult, type FirestoreDocSnapshot } from "./readDoc.js";
import {
  readControl, applyToPg, recordViolation,
  ReplControlError, type PgQueryable, type AlertEvent,
} from "./pgSink.js";
import type { ReplResultCode } from "./version.js";

export interface CollectionPolicy {
  grade?: string;
  copy?: "full" | "exclude";
  excludeFields?: string[];
  tsField?: string | null;
  tsType?: string | null;
  note?: string;
}

export interface ReplicateDeps {
  db: {
    doc(path: string): {
      get(): Promise<FirestoreDocSnapshot>;
    };
  };
  pg: PgQueryable;
  policy: Record<string, CollectionPolicy>;
  alert: (event: AlertEvent) => void;
}

export async function replicatePath(
  path: string,
  deps: ReplicateDeps
): Promise<{ result: ReplResultCode }> {
  const split = splitPath(path);
  if (!split) {
    return { result: "ignored_path" };
  }

  const pol = deps.policy[split.policyKey];
  if (!pol) {
    await recordViolation(
      deps.pg,
      "UNKNOWN_COLLECTION",
      path,
      { policyKey: split.policyKey },
      deps.alert
    );
    return { result: "unknown_collection" };
  }

  if (pol.copy === "exclude") {
    return { result: "excluded" };
  }

  const controlBefore = await readControl(deps.pg);
  if (!controlBefore) {
    throw new ReplControlError("RECORD_MISSING");
  }

  const snap = await deps.db.doc(path).get();
  const readResult = toReadResult(snap, { excludeFields: pol.excludeFields ?? [] });

  return await applyToPg(deps.pg, {
    path,
    split,
    readResult,
    controlBefore,
    alert: deps.alert,
  });
}
