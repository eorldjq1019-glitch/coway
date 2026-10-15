import { test } from "vitest";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildOfficialPriceCsv, CSV_HEADER } from "./officialPriceCsv.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test("buildOfficialPriceCsv: pricingBulk.ts exportPriceTablesCsv 머리줄과 일치 (\\uFEFF 제외)", () => {
  const pricingBulkPath = path.join(__dirname, "../server/db/pricingBulk.ts");
  const content = fs.readFileSync(pricingBulkPath, "utf-8");
  const match = content.match(/"(?:\\uFEFF)?(productId,productName,[^"\r\n]+)"/);
  assert.ok(match, "pricingBulk.ts 에서 CSV 머리줄을 찾아야 합니다");
  assert.equal(CSV_HEADER, match[1]);
});

test("buildOfficialPriceCsv: 정상 2제품 → 행 수·셀 키 값 검증", () => {
  const official = {
    products: {
      p1: {
        name: "정수기 1",
        prices: [
          { careType: "visit", termMonths: 36, monthlyFee: 35000 },
          { careType: "self", termMonths: 60, monthlyFee: 29000 },
        ],
      },
      p2: {
        name: "공기청정기 2",
        prices: [
          { careType: "visit", termMonths: 72, monthlyFee: 42000 },
        ],
      },
    },
  };

  const { csv, rows, skipped } = buildOfficialPriceCsv(official);
  assert.equal(skipped.length, 0);
  assert.equal(rows.length, 3);
  assert.equal(rows[0], 'p1,"정수기 1",general,36,visit,35000');
  assert.equal(rows[1], 'p1,"정수기 1",general,60,self,29000');
  assert.equal(rows[2], 'p2,"공기청정기 2",general,72,visit,42000');

  const lines = csv.split("\n");
  assert.equal(lines.length, 4);
  assert.equal(lines[0], CSV_HEADER);
});

test("buildOfficialPriceCsv: skipIds 제품 제외 검증", () => {
  const official = {
    products: {
      p1: {
        name: "제품 1",
        prices: [{ careType: "visit", termMonths: 36, monthlyFee: 30000 }],
      },
      p2: {
        name: "제품 2",
        prices: [{ careType: "visit", termMonths: 36, monthlyFee: 40000 }],
      },
    },
  };

  const skipIds = new Set(["p1"]);
  const { rows, skipped } = buildOfficialPriceCsv(official, { skipIds });

  assert.equal(rows.length, 1);
  assert.equal(rows[0], 'p2,"제품 2",general,36,visit,40000');
  assert.equal(skipped.length, 1);
  assert.deepEqual(skipped[0], { id: "p1", reason: "기존 가격표 있음" });
});

test("buildOfficialPriceCsv: monthlyFee null, 0, 소수, 문자, 음수 제외", () => {
  const official = {
    products: {
      p1: {
        name: "제품 1",
        prices: [
          { careType: "visit", termMonths: 36, monthlyFee: null },
          { careType: "visit", termMonths: 60, monthlyFee: 0 },
          { careType: "visit", termMonths: 72, monthlyFee: 29000.5 },
          { careType: "visit", termMonths: 84, monthlyFee: "30000" },
          { careType: "visit", termMonths: 108, monthlyFee: -5000 },
          { careType: "self", termMonths: 60, monthlyFee: 25000 },
        ],
      },
    },
  };

  const { rows, skipped } = buildOfficialPriceCsv(official);
  assert.equal(rows.length, 1);
  assert.equal(rows[0], 'p1,"제품 1",general,60,self,25000');
  assert.equal(skipped.length, 0);
});

test("buildOfficialPriceCsv: term 48 및 지원 안하는 term/careType 제외", () => {
  const official = {
    products: {
      p1: {
        name: "제품 1",
        prices: [
          { careType: "visit", termMonths: 48, monthlyFee: 30000 },
          { careType: "other", termMonths: 36, monthlyFee: 30000 },
          { careType: "visit", termMonths: 12, monthlyFee: 30000 },
        ],
      },
    },
  };

  const { rows, skipped } = buildOfficialPriceCsv(official);
  assert.equal(rows.length, 0);
  assert.equal(skipped.length, 1);
  assert.deepEqual(skipped[0], { id: "p1", reason: "가격 없음" });
});

test("buildOfficialPriceCsv: 중복 조합 첫 값 유지", () => {
  const official = {
    products: {
      p1: {
        name: "제품 1",
        prices: [
          { careType: "visit", termMonths: 36, monthlyFee: 30000 },
          { careType: "visit", termMonths: 36, monthlyFee: 40000 },
        ],
      },
    },
  };

  const { rows, skipped } = buildOfficialPriceCsv(official);
  assert.equal(rows.length, 1);
  assert.equal(rows[0], 'p1,"제품 1",general,36,visit,30000');
  assert.equal(skipped.length, 0);
});

test("buildOfficialPriceCsv: 이름의 쉼표·따옴표 제거", () => {
  const official = {
    products: {
      p1: {
        name: '아이콘, "얼음" 정수기',
        prices: [
          { careType: "visit", termMonths: 36, monthlyFee: 30000 },
        ],
      },
    },
  };

  const { rows } = buildOfficialPriceCsv(official);
  assert.equal(rows.length, 1);
  assert.equal(rows[0], 'p1,"아이콘 얼음 정수기",general,36,visit,30000');
});
