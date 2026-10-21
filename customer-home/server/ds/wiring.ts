import { firestore } from "../_core/firestore.js";
import { getPool } from "../_core/db/index.js";
import { createControlSource, type ControlSource } from "./controlSource.js";
import { DS_CONTROL_PATH } from "./protocol.js";

let defaultSource: ControlSource | null = null;

export function getControlSource(): ControlSource {
  if (!defaultSource) {
    defaultSource = createControlSource({
      async readFs() {
        const doc = await firestore.doc(DS_CONTROL_PATH).get();
        return doc.exists ? doc.data() : null;
      },
      async readPg() {
        const pool = getPool();
        const res = await pool.query<{ value: unknown }>(
          "SELECT value FROM fs.meta WHERE key = 'control';"
        );
        return res.rows[0]?.value ?? null;
      },
    });
  }
  return defaultSource;
}

export function resetControlSourceForTest(): void {
  defaultSource = null;
}
