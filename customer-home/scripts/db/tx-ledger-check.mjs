import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractTxSites } from "./extract-tx-sites.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CUSTOMER_HOME_DEFAULT = path.resolve(__dirname, "../..");

export function checkTxLedger(baseDir = CUSTOMER_HOME_DEFAULT, opts = {}) {
  const ledgerPath = opts.ledgerPath || path.join(baseDir, "server/repo/tx-ledger.json");
  if (!fs.existsSync(ledgerPath)) {
    return { pass: false, error: `tx-ledger.json 없음: ${ledgerPath}` };
  }

  const ledgerRaw = opts.customLedger || JSON.parse(fs.readFileSync(ledgerPath, "utf8"));
  const entries = Array.isArray(ledgerRaw) ? ledgerRaw : (ledgerRaw.entries || ledgerRaw.sites || []);
  const strict = Boolean(ledgerRaw.strict);

  const extracted = opts.customSites || extractTxSites(baseDir);
  const extractSet = new Set(extracted);

  const seen = new Set();
  const duplicates = [];
  for (const e of entries) {
    if (seen.has(e.site)) duplicates.push(e.site);
    seen.add(e.site);
  }
  if (duplicates.length > 0) {
    return { pass: false, error: `원장 내 중복 site 발견 (${duplicates.length}건): ${duplicates.join(", ")}` };
  }

  const ledgerSiteSet = new Set(entries.map((e) => e.site));
  const missingInLedger = extracted.filter((s) => !ledgerSiteSet.has(s));
  const extraInLedger = entries.map((e) => e.site).filter((s) => !extractSet.has(s));

  if (missingInLedger.length > 0 || extraInLedger.length > 0) {
    return {
      pass: false,
      error: `원장과 실제 runTransaction 사이트 불일치 (누락: ${missingInLedger.length}건, 초과: ${extraInLedger.length}건)`,
      missingInLedger,
      extraInLedger,
    };
  }

  if (strict) {
    const requiredKeys = ["newFn", "invariant", "reads", "guarantee", "raceTest"];
    const emptyErrors = [];
    const guaranteeErrors = [];
    const raceTestErrors = [];

    for (const e of entries) {
      for (const k of requiredKeys) {
        if (e[k] === null || e[k] === undefined || String(e[k]).trim() === "") {
          emptyErrors.push(`${e.site}: ${k} 누락`);
        }
      }
      if (e.reads && /(조건|부재|쿼리|where|query|phantom)/i.test(String(e.reads))) {
        const g = String(e.guarantee || "").trim();
        if (g === "행 FOR UPDATE" || g === "FOR UPDATE") {
          guaranteeErrors.push(`${e.site}: 조건 쿼리/부재 행인데 guarantee가 '행 FOR UPDATE' 뿐임 (SPEC §3-1 위반)`);
        }
      }
      if (e.raceTest) {
        const testPath = path.resolve(baseDir, e.raceTest);
        if (!fs.existsSync(testPath)) {
          raceTestErrors.push(`${e.site}: raceTest 파일 없음: ${e.raceTest}`);
        }
      }
    }

    if (emptyErrors.length > 0 || guaranteeErrors.length > 0 || raceTestErrors.length > 0) {
      return {
        pass: false,
        error: `strict 검증 실패: 빈 칸 ${emptyErrors.length}건, 보장 위반 ${guaranteeErrors.length}건, 시험 파일 부재 ${raceTestErrors.length}건`,
        emptyErrors,
        guaranteeErrors,
        raceTestErrors,
      };
    }
  }

  return { pass: true, count: entries.length, strict };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const res = checkTxLedger();
  if (!res.pass) {
    console.error("FAIL:", res.error);
    if (res.missingInLedger?.length) console.error("  누락 사이트:", res.missingInLedger);
    if (res.extraInLedger?.length) console.error("  초과 사이트:", res.extraInLedger);
    if (res.emptyErrors?.length) console.error("  빈 칸 목록:", res.emptyErrors);
    if (res.guaranteeErrors?.length) console.error("  보장 규칙 위반:", res.guaranteeErrors);
    if (res.raceTestErrors?.length) console.error("  시험 부재 목록:", res.raceTestErrors);
    process.exit(1);
  }
  console.log(`PASS: 트랜잭션 원장 검증 성공 (${res.count}개 사이트 일치, strict: ${res.strict})`);
  process.exit(0);
}
