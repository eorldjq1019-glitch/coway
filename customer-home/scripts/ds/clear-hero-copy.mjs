/**
 * clear-hero-copy.mjs
 * 운영/개발 DB의 첫 화면 문구 3개(heroEyebrow, heroHeadline, heroStatLine)를 비우는 스크립트
 *
 * 사용법:
 *   node --env-file=.env --env-file=.env.local --import tsx scripts/ds/clear-hero-copy.mjs [--apply --allow-prod]
 *
 * 옵션:
 *   --apply              실제 실행 (누락 시 미리보기 DRY-RUN)
 *   --allow-prod         운영 프로젝트에 실제 apply 실행 시 필수 동의 플래그
 *   -h, --help           사용법 출력
 */

import { assertProdProject, DS_PROD_PROJECT_ID } from "./lib/project.mjs";

export const HERO_COPY_KEYS = Object.freeze([
  "heroEyebrow",
  "heroHeadline",
  "heroStatLine",
]);

const USAGE = `사용법:
  node --env-file=.env --env-file=.env.local --import tsx scripts/ds/clear-hero-copy.mjs [--apply --allow-prod]

옵션:
  --apply              실제 실행 (누락 시 미리보기 DRY-RUN)
  --allow-prod         운영 프로젝트에 실제 apply 실행 시 필수 동의 플래그
  -h, --help           사용법 출력`;

async function loadPartnerSettingsDb() {
  return await import("../../server/db/partnerSettings.ts");
}

export function parseArgs(argv = process.argv.slice(2)) {
  let isApply = false;
  let allowProd = false;

  for (const a of argv) {
    if (a === "--apply") isApply = true;
    else if (a === "--allow-prod") allowProd = true;
  }

  if (isApply && !allowProd) {
    throw new Error("--apply 실행 시 안전을 위해 --allow-prod 플래그가 함께 필요합니다.");
  }

  return { isApply, allowProd };
}

export async function planClearHeroCopy({
  argv = [],
  env = process.env,
  getSetting,
  upsertSetting,
}) {
  const { isApply, allowProd } = parseArgs(argv);

  if (isApply) {
    assertProdProject({ env });
  }

  let getter = getSetting;
  if (!getter) {
    const mod = await loadPartnerSettingsDb();
    getter = mod.partnerGetSetting;
  }

  const currentValues = {};
  for (const key of HERO_COPY_KEYS) {
    currentValues[key] = await getter(key);
  }

  if (!isApply) {
    return {
      mode: "dry-run",
      writesCount: 0,
      currentValues,
    };
  }

  return {
    mode: "apply",
    writesCount: HERO_COPY_KEYS.length,
    currentValues,
  };
}

export async function runClearHeroCopy({
  argv = [],
  env = process.env,
  getSetting,
  upsertSetting,
}) {
  let getter = getSetting;
  let setter = upsertSetting;

  if (!getter || !setter) {
    const mod = await loadPartnerSettingsDb();
    if (!getter) getter = mod.partnerGetSetting;
    if (!setter) setter = mod.partnerUpsertSetting;
  }

  const plan = await planClearHeroCopy({
    argv,
    env,
    getSetting: getter,
    upsertSetting: setter,
  });

  if (plan.mode === "dry-run") {
    console.log("[clear-hero-copy] 미리보기 모드 (DRY-RUN)");
    console.log("현재 설정값:");
    for (const key of HERO_COPY_KEYS) {
      console.log(`  - ${key}: ${JSON.stringify(plan.currentValues[key])}`);
    }
    console.log("실제 적용하려면 --apply (--allow-prod) 옵션을 사용하세요.");
    return plan;
  }

  console.log("[clear-hero-copy] 실제 적용 시작...");
  for (const key of HERO_COPY_KEYS) {
    await setter(key, "");
  }

  const updatedValues = {};
  for (const key of HERO_COPY_KEYS) {
    updatedValues[key] = await getter(key);
  }

  console.log("[clear-hero-copy] 초기화 완료:");
  for (const key of HERO_COPY_KEYS) {
    console.log(`  - ${key}: ${JSON.stringify(updatedValues[key])}`);
  }

  return {
    mode: "apply",
    writesCount: HERO_COPY_KEYS.length,
    updatedValues,
  };
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.includes("-h") || argv.includes("--help")) {
    console.log(USAGE);
    process.exit(0);
  }

  try {
    await runClearHeroCopy({ argv, env: process.env });
  } catch (err) {
    console.error("[clear-hero-copy] 에러 발생:", err?.message || err);
    process.exit(1);
  }
}

const isDirectEntry =
  import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}` ||
  process.argv[1]?.endsWith("clear-hero-copy.mjs");

if (isDirectEntry) {
  main();
}
