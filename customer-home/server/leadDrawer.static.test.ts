import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { convertLeadItemsToEstimateProducts, formatPreferredTime } from "../client/src/components/admin/AdminLeadSummaryCard";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

describe("FX-DRW1 정적 검사 및 순수 함수 검증 (server/leadDrawer.static.test.ts)", () => {
  it("ClaimLeadButton.tsx 에 leadInbox.list.invalidate 가 존재한다", () => {
    const p = path.join(rootDir, "client/src/components/admin/ClaimLeadButton.tsx");
    const content = fs.readFileSync(p, "utf-8");
    expect(content).toContain("leadInbox.list.invalidate");
  });

  it("AdminLeadSummaryCard.tsx 에 fmtKst, referralCode, lead.marketingConsentAt 이 있고 PIPA, installCheck), contactGuard) 가 없다", () => {
    const p = path.join(rootDir, "client/src/components/admin/AdminLeadSummaryCard.tsx");
    const content = fs.readFileSync(p, "utf-8");
    expect(content).toContain("fmtKst");
    expect(content).toContain("referralCode");
    expect(content).toContain("lead.marketingConsentAt");
    expect(content).not.toContain("PIPA");
    expect(content).not.toContain("installCheck)");
    expect(content).not.toContain("contactGuard)");
  });

  it("AdminLeadDetailDrawer.tsx activeAgents 줄에 president 가 포함된다", () => {
    const p = path.join(rootDir, "client/src/components/admin/AdminLeadDetailDrawer.tsx");
    const content = fs.readFileSync(p, "utf-8");
    expect(content).toMatch(/activeAgents[\s\S]*?president/);
  });

  it("server/leadAccessHelpers.ts toLeadListItem 에 referralCode 가 포함된다", () => {
    const p = path.join(rootDir, "server/leadAccessHelpers.ts");
    const content = fs.readFileSync(p, "utf-8");
    expect(content).toMatch(/toLeadListItem[\s\S]*?referralCode/);
  });

  it("LeadQuoteSimulator.tsx 에 flex-wrap 이 포함된다", () => {
    const p = path.join(rootDir, "client/src/components/admin/LeadQuoteSimulator.tsx");
    const content = fs.readFileSync(p, "utf-8");
    expect(content).toContain("flex-wrap");
  });

  it("견적서 변환 순수 함수: 상품 2개 -> 2개 행, 빈 값 -> 빈 배열", () => {
    expect(convertLeadItemsToEstimateProducts(null)).toEqual([]);
    expect(convertLeadItemsToEstimateProducts(undefined)).toEqual([]);
    expect(convertLeadItemsToEstimateProducts([])).toEqual([]);

    const items = [
      { productId: "p1", name: "아이콘 정수기", monthlyFee: 31900, term: 5 },
      { productId: "p2", name: "노블 공기청정기", monthlyFee: 25900, term: 5 },
    ];
    const converted = convertLeadItemsToEstimateProducts(items);
    expect(converted).toHaveLength(2);
    expect(converted[0].id).toBe("p1");
    expect(converted[0].name).toBe("아이콘 정수기");
    expect(converted[0].monthlyFee).toBe(31900);
    expect(converted[1].id).toBe("p2");
    expect(converted[1].name).toBe("노블 공기청정기");
    expect(converted[1].monthlyFee).toBe(25900);
  });

  it("fmtKst 변환 단언: 2026-09-12T04:00:00.000Z -> 결과에 13:00 또는 오후 01:00 포함", () => {
    const formatted = formatPreferredTime("2026-09-12T04:00:00.000Z");
    const has13or01 = formatted.includes("13:00") || formatted.includes("오후 01:00");
    expect(has13or01).toBe(true);
  });
});
