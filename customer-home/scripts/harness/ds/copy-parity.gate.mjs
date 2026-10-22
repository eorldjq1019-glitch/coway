import fs from "node:fs";
import path from "node:path";

export const name = "ds-copy-parity (두 앱 복사본 쌍 바이트 동일)";

export const PAIRS = [
  "protocol.ts",
  "control.ts",
  "fsGuard.ts",
  "boot.ts",
  "inboxTypes.ts",
  "inboxAllow.ts",
  "inboxPg.ts",
  "inboxFs.ts",
  "inboxSubmit.ts",
];

const EXPECTED_FIRST_LINE =
  "// DS 복사본 쌍: customer-home/server/ds ↔ partners-recruiting/server/ds — 바이트 동일 유지(partners copyParity.test.ts)";

export async function run(baseDir) {
  const custDir = path.join(baseDir, "server", "ds");
  const partDir = path.resolve(baseDir, "..", "partners-recruiting", "server", "ds");

  if (!fs.existsSync(partDir)) {
    return {
      name,
      pass: false,
      error: `대상 폴더를 찾을 수 없습니다: ${partDir}`,
    };
  }

  for (const file of PAIRS) {
    const custFile = path.join(custDir, file);
    const partFile = path.join(partDir, file);

    if (!fs.existsSync(custFile)) {
      return {
        name,
        pass: false,
        error: `customer-home 복사본 누락: ${file}`,
      };
    }

    if (!fs.existsSync(partFile)) {
      return {
        name,
        pass: false,
        error: `partners-recruiting 복사본 누락: ${file}`,
      };
    }

    const custContent = fs.readFileSync(custFile, "utf-8");
    const partContent = fs.readFileSync(partFile, "utf-8");

    const custFirst = custContent.split("\n")[0].trim();
    const partFirst = partContent.split("\n")[0].trim();

    if (custFirst !== EXPECTED_FIRST_LINE) {
      return {
        name,
        pass: false,
        error: `customer-home ${file} 첫 줄 주석 불일치`,
      };
    }

    if (partFirst !== EXPECTED_FIRST_LINE) {
      return {
        name,
        pass: false,
        error: `partners-recruiting ${file} 첫 줄 주석 불일치`,
      };
    }

    if (custContent !== partContent) {
      return {
        name,
        pass: false,
        error: `복사본 쌍 바이트 불일치: ${file}`,
      };
    }
  }

  return { name, pass: true };
}
