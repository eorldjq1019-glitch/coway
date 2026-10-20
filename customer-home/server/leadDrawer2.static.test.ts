import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  fromSalesCopyValue,
  toSalesCopyValue,
  createEmptySalesCopyForm,
} from "../client/src/components/admin/salesCopyForm";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

describe("FX-DRW2 정적 검사 및 순수 함수 검증 (server/leadDrawer2.static.test.ts)", () => {
  it("① CtiSection(또는 CallControls)에 tel:, setInterval, clearInterval, unmaskConsultationPhone, canMakePhoneCall 가 있음", () => {
    const pSection = path.join(rootDir, "client/src/components/admin/AdminLeadCtiSection.tsx");
    const pControls = path.join(rootDir, "client/src/components/admin/AdminLeadCallControls.tsx");
    const cSection = fs.readFileSync(pSection, "utf-8");
    const cControls = fs.readFileSync(pControls, "utf-8");
    const combined = `${cSection}\n${cControls}`;

    expect(combined).toContain("tel:");
    expect(combined).toContain("setInterval");
    expect(combined).toContain("clearInterval");
    expect(combined).toContain("unmaskConsultationPhone");
    expect(combined).toContain("canMakePhoneCall");
  });

  it("② Widget, CtiSection, 모달, 드로어, 요약 카드에 0.3초, 코파일럿, 킬러, 공정위, WORM, 견적 스냅샷 이 없음", () => {
    const files = [
      "client/src/components/admin/CtiSalesCopilotWidget.tsx",
      "client/src/components/admin/AdminLeadCtiSection.tsx",
      "client/src/components/admin/CompetitorBattleCardModal.tsx",
      "client/src/components/admin/AdminLeadDetailDrawer.tsx",
      "client/src/components/admin/AdminLeadSummaryCard.tsx",
    ];

    const forbiddenWords = ["0.3초", "코파일럿", "킬러", "공정위", "WORM", "견적 스냅샷"];

    for (const rel of files) {
      const p = path.join(rootDir, rel);
      const content = fs.readFileSync(p, "utf-8");
      for (const word of forbiddenWords) {
        expect(content, `File ${rel} should not contain '${word}'`).not.toContain(word);
      }
    }
  });

  it("③ AdminSystem.tsx 가 AdminSalesCopyEditor 를 렌더", () => {
    const p = path.join(rootDir, "client/src/pages/AdminSystem.tsx");
    const content = fs.readFileSync(p, "utf-8");
    expect(content).toContain("AdminSalesCopyEditor");
    expect(content).toMatch(/<AdminSalesCopyEditor/);
  });

  it("④ salesCopyForm 순수 함수 실행: 빈 행 제거·4종 키 유지·깨진 입력(null, 문자열) -> 빈 폼", () => {
    // 깨진 입력 (null, string, number, undefined)
    const empty1 = fromSalesCopyValue(null);
    expect(empty1).toEqual(createEmptySalesCopyForm());

    const empty2 = fromSalesCopyValue("invalid string");
    expect(empty2).toEqual(createEmptySalesCopyForm());

    const empty3 = fromSalesCopyValue(12345);
    expect(empty3).toEqual(createEmptySalesCopyForm());

    // 4종 키 유지 및 빈 행 제거
    const inputForm = {
      objectionScripts: {
        price: { title: " 가격 ", script: " {monthlyFee} 비싸다 ", point: " 포인트1 " },
        term: { title: " 약정 ", script: " 5년 ", point: " 포인트2 " },
        family: { title: " 가족 ", script: " 상의 ", point: " 포인트3 " },
        care: { title: " 관리 ", script: " 필터자가교체 ", point: " 포인트4 " },
      },
      battleCard: [
        { spec: " 스펙1 ", coway: " 코웨이1 ", competitor: " 타사1 ", impact: " 의미1 ", cowayWin: true },
        { spec: "   ", coway: "", competitor: "", impact: "", cowayWin: false }, // empty row to be removed
      ],
      shareText: "  공유 문구  ",
      corePitch: "  핵심 소개  ",
    };

    const cleaned = toSalesCopyValue(inputForm);

    expect(cleaned.objectionScripts.price.title).toBe("가격");
    expect(cleaned.objectionScripts.price.script).toBe("{monthlyFee} 비싸다");
    expect(cleaned.objectionScripts.price.point).toBe("포인트1");
    expect(cleaned.objectionScripts.term.title).toBe("약정");
    expect(cleaned.objectionScripts.family.title).toBe("가족");
    expect(cleaned.objectionScripts.care.title).toBe("관리");

    expect(cleaned.battleCard).toHaveLength(1);
    expect(cleaned.battleCard[0]).toEqual({
      spec: "스펙1",
      coway: "코웨이1",
      competitor: "타사1",
      impact: "의미1",
      cowayWin: true,
    });
    expect(cleaned.shareText).toBe("공유 문구");
    expect(cleaned.corePitch).toBe("핵심 소개");

    // roundtrip test with fromSalesCopyValue
    const restored = fromSalesCopyValue(cleaned);
    expect(restored.objectionScripts.price.title).toBe("가격");
    expect(restored.battleCard).toHaveLength(1);
  });

  it("⑤ AdminKanbanCRM.tsx 에 referralCode 읽기", () => {
    const p = path.join(rootDir, "client/src/components/admin/kanban/KanbanCard.tsx");
    const content = fs.readFileSync(p, "utf-8");
    expect(content).toContain("referralCode");
    expect(content).toContain("data-user-content");
  });

  it("⑥ AdminLeadCallControls.tsx 에 lead?.phone 이 없고 * 검사(includes('*') 또는 /*/)가 있음", () => {
    const pControls = path.join(rootDir, "client/src/components/admin/AdminLeadCallControls.tsx");
    const cControls = fs.readFileSync(pControls, "utf-8");
    expect(cControls).not.toContain("lead?.phone");
    expect(cControls.includes('*') || /\*/.test(cControls)).toBe(true);
    expect(cControls).toMatch(/includes\("\*"\)|\/\*\//);
  });
});

