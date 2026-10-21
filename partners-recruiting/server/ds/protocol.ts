// DS 복사본 쌍: customer-home/server/ds ↔ partners-recruiting/server/ds — 바이트 동일 유지(partners copyParity.test.ts)

export const DS_PROTOCOL = 1;
// DS40 리허설 증거 2개가 생긴 뒤 커밋에서만 true (SPEC §2-1)
export const SUPABASE_PRIMARY_READY = false;
export const FS_TX_MAX_WRITES = 500;
// SPEC §2-1 S 체류 상한: 15분 (마이크로초)
export const REHEARSAL_MAX_STAY_US = 15 * 60 * 1_000_000;
export const DS_CONTROL_PATH = "_ds/control";
