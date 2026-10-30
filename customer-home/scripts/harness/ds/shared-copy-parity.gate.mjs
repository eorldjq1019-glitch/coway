import fs from "node:fs";
import path from "node:path";

export const name = "shared-copy-parity (공용 shared 복사본 바이트 동일)";

export const PAIRS = [
  "consultationCore.ts",
  "tokenHash.ts",
  "phoneHash.ts",
  "stripUndefined.ts",
  "phoneNormalize.ts",
  "landingTextFields.json",
];

export async function run(baseDir) {
  const custDir = path.join(baseDir, "shared");
  const partDir = path.resolve(baseDir, "..", "partners-recruiting", "shared");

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

    const custContent = fs.readFileSync(custFile, "binary").replace(/\r\n/g, "\n");
    const partContent = fs.readFileSync(partFile, "binary").replace(/\r\n/g, "\n");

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
