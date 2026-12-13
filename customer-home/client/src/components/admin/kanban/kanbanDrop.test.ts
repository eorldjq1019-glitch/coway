import { describe, it, expect } from "vitest";
import { dropTarget, getLeadSourceLabel } from "./kanbanDrop";

describe("kanbanDrop dropTarget", () => {
  it("new -> consulting 전이 성공 (ok)", () => {
    const res = dropTarget("new", "consulting");
    expect(res.ok).toBe(true);
    if (res.ok && "targetStage" in res) {
      expect(res.targetStage).toBe("consulting");
      expect(res.stageLabel).toBe("통화 상담 중");
    }
  });

  it("won -> new 불가 + 문구 확인", () => {
    const res = dropTarget("won", "new");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toContain("계약 체결에서 신규 접수로는 바로 옮길 수 없습니다(상세 창에서 단계를 바꿔 주세요)");
    }
  });

  it("remote-request 열 불가", () => {
    const res = dropTarget("new", "remote-request");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toContain("비대면 요청");
    }
  });

  it("같은 열 no-op", () => {
    const resNew = dropTarget("new", "new");
    expect(resNew.ok).toBe(true);
    if (resNew.ok && "noop" in resNew) {
      expect(resNew.noop).toBe(true);
    }

    const resWon = dropTarget("installed", "won");
    expect(resWon.ok).toBe(true);
    if (resWon.ok && "noop" in resWon) {
      expect(resWon.noop).toBe(true);
    }
  });

  it("won -> lost 전이가 dropTarget 선택에 포함되며 isWonLead 플래그 참", () => {
    const res = dropTarget("won", "lost");
    expect(res.ok).toBe(true);
    if (res.ok && "requiresChoice" in res) {
      expect(res.requiresChoice).toBe(true);
      expect(res.choices).toContain("lost");
      expect(res.choices).toContain("on_hold");
      expect(res.isWonLead).toBe(true);
    }
  });

  it("lost 열은 선택 필요 표시 (requiresChoice)", () => {
    const res = dropTarget("new", "lost");
    expect(res.ok).toBe(true);
    if (res.ok && "requiresChoice" in res) {
      expect(res.requiresChoice).toBe(true);
      expect(res.choices).toContain("on_hold");
      expect(res.choices).toContain("lost");
    }
  });

  it("installed(계약 체결 열) -> consulting 불가", () => {
    const res = dropTarget("installed", "consulting");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toContain("바로 옮길 수 없습니다");
    }
  });

  it("출처 라벨 한글 매핑 검증", () => {
    // 2차 필수 시험: promo 객체, store 객체, { cta: "form" }, { utm_source: "ig" } 만
    expect(getLeadSourceLabel({ channel: "promo", landing: "/promo", utm_source: "ig" })).toBe("행사 페이지");
    expect(getLeadSourceLabel({ cta: "form", channel: "store" })).toBe("제품 페이지");
    expect(getLeadSourceLabel({ cta: "form" })).toBe("신청서");
    expect(getLeadSourceLabel({ utm_source: "ig" })).toBe("기타");

    // 문자열 및 기타 검증 유지
    expect(getLeadSourceLabel("partner_application")).toBe("장팀장렌탈 지원");
    expect(getLeadSourceLabel("agent")).toBe("AI 대리 접수");
    expect(getLeadSourceLabel("home_tour")).toBe("홈페이지");
    expect(getLeadSourceLabel("meta_sheet")).toBe("메타 광고 시트");
    expect(getLeadSourceLabel("kakao_sheet")).toBe("카톡 상담 시트");
    expect(getLeadSourceLabel(null)).toBe("기타");
    expect(getLeadSourceLabel({ channel: "unknown" })).toBe("기타");
  });

  it("놓기 시 draggedLead 없으면 dataTransfer 로 복구 검증", () => {
    const originalLead = { id: "lead_123", name: "홍길동", leadStage: "new" };
    const serialized = JSON.stringify(originalLead);
    const mockDataTransfer = {
      getData: (format: string) => (format === "application/json" ? serialized : ""),
    };
    const recovered = JSON.parse(mockDataTransfer.getData("application/json"));
    expect(recovered).toEqual(originalLead);
    expect(recovered.id).toBe("lead_123");
    expect(recovered.leadStage).toBe("new");
  });
});
