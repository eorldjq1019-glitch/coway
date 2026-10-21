import { DB_ERR_UNAVAILABLE, DbError } from "./errors.js";
import type { DbClientLike } from "./pool.js";
import { decideWrite } from "../../ds/control.js";
import { DS_PROTOCOL, SUPABASE_PRIMARY_READY } from "../../ds/protocol.js";

export interface AssertWritableOptions {
  expectedProtocol?: number;
  ready?: boolean;
}

// BEGIN 된 연결에서만 의미가 있다(FOR SHARE 는 트랜잭션 끝까지 유지) — withTx 밖에서 부르지 마라
export async function assertWritable(
  client: DbClientLike,
  opts?: AssertWritableOptions | number
): Promise<void> {
  const expectedProtocol =
    typeof opts === "number" ? opts : opts?.expectedProtocol ?? DS_PROTOCOL;
  const ready = typeof opts === "object" ? opts?.ready ?? SUPABASE_PRIMARY_READY : SUPABASE_PRIMARY_READY;

  const res = await client.query<{ value: unknown; now_us: string | number | bigint }>(
    `SELECT value, (extract(epoch from clock_timestamp())*1000000)::bigint as now_us FROM fs.meta WHERE key = 'control' FOR SHARE;`
  );

  const row = res.rows[0];
  if (!row) {
    throw new DbError(
      DB_ERR_UNAVAILABLE,
      "UNAVAILABLE: write blocked by ds fence (RECORD_MISSING)"
    );
  }

  const nowUs = typeof row.now_us === "bigint" ? row.now_us : BigInt(row.now_us ?? 0);
  const decision = decideWrite({
    record: row.value,
    self: "supabase",
    protocol: expectedProtocol,
    ready,
    nowUs,
  });

  if (!decision.ok) {
    throw new DbError(
      DB_ERR_UNAVAILABLE,
      `UNAVAILABLE: write blocked by ds fence (${decision.reason})`
    );
  }
}
