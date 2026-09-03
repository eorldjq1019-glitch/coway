import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";

export async function recordSyncFailure(input: {
  stage: string;
  consultationId: string;
  message: string;
}): Promise<void> {
  try {
    await firestore.collection("sync_failures").add({
      ...input,
      createdAt: new Date(),
    });
  } catch (err) {
    captureServerError(err, {
      context: "recordSyncFailure",
      stage: input.stage,
      consultationId: input.consultationId,
    });
  }
}
