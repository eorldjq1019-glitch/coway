import type { PgFenceClient } from "./fencePg.js";

// DS19 가 효과 표 열 계약을 바꾸면 이 파일 한 곳만 고친다. 표 이름은 주입받고 식별자는 허용 패턴으로 검증한다.
const TABLE_PATTERN = /^[a-z_]+(\.[a-z_]+)?$/;

export interface PgEffect {
  id: string;
  kind: string;
  payload: unknown;
}

export async function insertEffectsPg(
  client: PgFenceClient,
  table: string,
  effects: PgEffect[]
): Promise<string[]> {
  if (typeof table !== "string" || !TABLE_PATTERN.test(table)) {
    throw new Error(`Invalid effects table name: ${String(table)}`);
  }
  const created: string[] = [];
  for (const effect of effects) {
    const res = await client.query<{ id: string }>(
      `INSERT INTO ${table} (id, kind, payload) VALUES ($1, $2, $3::jsonb) ON CONFLICT (id) DO NOTHING RETURNING id`,
      [effect.id, effect.kind, JSON.stringify(effect.payload ?? null)]
    );
    if (res.rows.length > 0) created.push(effect.id);
  }
  return created;
}
