import { FieldValue } from "firebase-admin/firestore";
import { fsGuardedTx, type FsDbLike, type FsTransactionLike } from "../fsGuard.js";
import { decideFence } from "./fence.js";
import { decideMarker } from "./marker.js";
import {
  type FencedRunner,
  ReplayAbortedError,
} from "./types.js";

export function createFencedRunnerFs(db: FsDbLike): FencedRunner {
  return {
    store: "firestore",
    async run<T>(
      args: { id: string; gen: number; hash: string; signal?: AbortSignal },
      fn: (tx: FsTransactionLike) => Promise<T>
    ): Promise<{ applied: true; value: T } | { applied: false; reason: "already_applied" }> {
      const { id, gen, hash, signal } = args;

      if (signal?.aborted) {
        throw new ReplayAbortedError();
      }

      const fenceRef = db.doc(`_dsFence/${id}`);
      const appliedRef = db.doc(`_dsApplied/${id}`);

      return fsGuardedTx(db, async (tx: FsTransactionLike) => {
        if (signal?.aborted) {
          throw new ReplayAbortedError();
        }

        // 1. _dsFence/{id} 읽기
        const fenceSnap = await tx.get(fenceRef);
        const storedFenceGen = fenceSnap.exists
          ? (fenceSnap.data() as Record<string, unknown> | undefined)?.gen
          : null;
        decideFence({ stored: storedFenceGen, mine: gen });

        // 2. _dsApplied/{id} 읽기
        const appliedSnap = await tx.get(appliedRef);
        const existingHash = appliedSnap.exists
          ? (appliedSnap.data() as Record<string, unknown> | undefined)?.payloadHash
          : null;
        const markerDecision = decideMarker({
          existingHash: typeof existingHash === "string" ? existingHash : null,
          inboxHash: hash,
        });

        if (markerDecision.op === "already_applied") {
          return { applied: false, reason: "already_applied" };
        }

        if (signal?.aborted) {
          throw new ReplayAbortedError();
        }

        // 3. fn 실행 (핸들러 본문)
        const value = await fn(tx);

        if (signal?.aborted) {
          throw new ReplayAbortedError();
        }

        // 4. 마커 create -> 5. 펜스 set
        tx.create(appliedRef, {
          inboxId: id,
          payloadHash: hash,
          gen,
          appliedAt: FieldValue.serverTimestamp(),
        });

        tx.set(fenceRef, {
          key: id,
          gen,
          updatedAt: FieldValue.serverTimestamp(),
        });

        return { applied: true, value };
      });
    },
  };
}
