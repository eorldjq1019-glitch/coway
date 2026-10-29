/**
 * seed-control.mjs
 * DS4 제어 레코드(_ds/control, Firestore 주 저장소) 생성 스크립트
 *
 * 사용법:
 *   node --env-file=.env --env-file=.env.local --import tsx scripts/ds/seed-control.mjs [--apply --allow-prod]
 *
 * 옵션:
 *   --apply              실제 생성 실행 (누락 시 미리보기 DRY-RUN)
 *   --allow-prod         운영 프로젝트에 실제 apply 실행 시 필수 동의 플래그
 *   -h, --help           사용법 출력
 */

import { parseControl } from "../../server/ds/control.js";
import { DS_CONTROL_PATH } from "../../server/ds/protocol.js";
import { assertProdProject, DS_PROD_PROJECT_ID } from "./lib/project.mjs";

export const DEFAULT_CONTROL_RECORD = Object.freeze({
  n: 1,
  primary: "firestore",
  open: true,
  frozenAtUs: null,
  protocol: 1,
  rehearsal: null,
  switching: false,
});

const USAGE = `사용법:
  node --env-file=.env --env-file=.env.local --import tsx scripts/ds/seed-control.mjs [--apply --allow-prod]

옵션:
  --apply              실제 생성 실행 (누락 시 미리보기 DRY-RUN)
  --allow-prod         운영 프로젝트에 실제 apply 실행 시 필수 동의 플래그
  -h, --help           사용법 출력`;

export function planSeed({ fsRaw, pgRaw }) {
  if (fsRaw !== null && fsRaw !== undefined) {
    const parsedFs = parseControl(fsRaw);
    if (!parsedFs) {
      return {
        action: "abort",
        reason: `Firestore 기존 제어 레코드의 형식 검증 실패 (깨진 값)`,
      };
    }
    return {
      action: "skip",
      reason: `Firestore 제어 레코드가 이미 존재하며 유효합니다.`,
    };
  }

  if (pgRaw !== null && pgRaw !== undefined) {
    const parsedPg = parseControl(pgRaw);
    if (parsedPg) {
      if (parsedPg.primary === "supabase") {
        return {
          action: "abort",
          reason: `PostgreSQL 제어 레코드의 primary가 'supabase'입니다. 주 저장소가 Firestore가 아닌 상태에서 생성할 수 없습니다.`,
        };
      }
      return {
        action: "create",
        record: JSON.parse(JSON.stringify(parsedPg)),
      };
    }
  }

  return {
    action: "create",
    record: JSON.parse(JSON.stringify(DEFAULT_CONTROL_RECORD)),
  };
}

export async function runSeed({ reader, writer, apply }) {
  const [fsRaw, pgRaw] = await Promise.all([
    reader.readFs(),
    reader.readPg(),
  ]);

  const plan = planSeed({ fsRaw, pgRaw });

  if (plan.action === "abort") {
    console.error(`[중단] ${plan.reason}`);
    return { exitCode: 1, action: "abort" };
  }

  if (plan.action === "skip") {
    console.log(`[건너뜀] ${plan.reason}`);
    return { exitCode: 0, action: "skip" };
  }

  if (!apply) {
    console.log(`[미리보기] DRY-RUN 모드입니다. 생성 예정 레코드:`);
    console.log(JSON.stringify(plan.record, null, 2));
    return { exitCode: 0, action: "create", applied: false };
  }

  console.log(`[실행] Firestore 제어 레코드 생성을 시도합니다...`);
  await writer.create(plan.record);

  const reRead = await reader.readFs();
  const parsed = parseControl(reRead);
  if (!parsed) {
    console.error(`[오류] 생성 후 재조회 검증 실패 (레코드 없음 또는 파싱 실패)`);
    return { exitCode: 1, action: "create", applied: true, success: false };
  }

  console.log(
    `[완료] 제어 레코드 생성 성공: n=${parsed.n} primary=${parsed.primary} open=${parsed.open} protocol=${parsed.protocol}`
  );
  return { exitCode: 0, action: "create", applied: true, success: true, record: parsed };
}

function parseArgs(argv = process.argv.slice(2)) {
  let isApply = false;
  let allowProd = false;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--apply") isApply = true;
    else if (a === "--allow-prod") allowProd = true;
    else if (a === "-h" || a === "--help") {
      console.log(USAGE);
      process.exit(0);
    } else {
      console.error(`[오류] 알 수 없는 인자: ${a}\n${USAGE}`);
      process.exit(2);
    }
  }

  if (isApply && !allowProd) {
    console.error(`[오류] --apply 실행 시 안전을 위해 --allow-prod 플래그가 함께 필요합니다.\n${USAGE}`);
    process.exit(2);
  }

  return { isApply, allowProd };
}

export async function main() {
  try {
    assertProdProject({ env: process.env });
  } catch (err) {
    console.error(`[오류] 프로젝트 검증 실패: ${err?.message ?? err}`);
    process.exit(err.exitCode ?? 2);
  }

  const { isApply } = parseArgs();
  console.log(`[시작] 프로젝트: ${DS_PROD_PROJECT_ID} | 모드: ${isApply ? "APPLY (실제 생성)" : "PREVIEW (미리보기)"}`);

  const { firestore } = await import("../../server/_core/firestore.js");
  const { getPool } = await import("../../server/_core/db/index.js");

  const reader = {
    async readFs() {
      const doc = await firestore.doc(DS_CONTROL_PATH).get();
      return doc.exists ? doc.data() : null;
    },
    async readPg() {
      try {
        const pool = getPool();
        const res = await pool.query("SELECT value FROM fs.meta WHERE key = 'control';");
        return res.rows[0]?.value ?? null;
      } catch (err) {
        console.warn(`[경고] PostgreSQL 메타 조회 실패 (무시하고 계속 진행): ${err?.message ?? err}`);
        return null;
      }
    },
  };

  const writer = {
    async create(record) {
      await firestore.doc(DS_CONTROL_PATH).create(record);
    },
  };

  const result = await runSeed({ reader, writer, apply: isApply });
  process.exit(result.exitCode);
}

if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("scripts/ds/seed-control.mjs")) {
  main().catch((err) => {
    console.error(`[치명적 오류] ${err?.stack || err}`);
    process.exit(1);
  });
}
