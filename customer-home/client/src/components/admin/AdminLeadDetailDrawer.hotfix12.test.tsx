// @vitest-environment jsdom
if (typeof navigator !== "undefined") Object.defineProperty(navigator, "clipboard", { value: { writeText: () => {} }, configurable: true });

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup, fireEvent, screen } from "@testing-library/react";
import { AdminLeadDetailDrawer, formatPreferredTime } from "./AdminLeadDetailDrawer";
import { LeadIntakePanel } from "./LeadIntakePanel";

const mockConfirmHqTransferred = vi.fn();
const mockI18nDict: Record<string, string> = {
  "admin.drawer.leadIntelligence": "상담 정보 및 중복 방지 가드",
  "admin.intake.confirmTransfer": "본사 이관 완료 처리",
  "admin.intake.confirmTransferCaption": "주민등록번호는 본사 접수 완료 후 야간 배치에서 자동 파기됩니다. 상담 기록·계약 정보는 5년 보존 후 자동 파기됩니다.",
  "admin.intake.dialogTitle": "본사 이관 완료 확인",
  "admin.intake.dialogDescription": "주민등록번호는 본사 접수 완료 후 야간 배치에서 자동 파기됩니다. 상담 기록·계약 정보는 5년 보존 후 자동 파기됩니다.",
  "admin.intake.dialogCancel": "취소",
  "admin.intake.dialogConfirm": "이관 완료 확인",
  "admin.intake.transferredToast": "본사 이관이 완료되었습니다. 주민등록번호는 야간 배치에서 자동 파기되며, 상담 기록·계약 정보는 5년 보존 후 자동 파기됩니다.",
};

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({ t: (k: string) => mockI18nDict[k] || k }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      consultations: { invalidate: vi.fn() },
      appointments: { list: { invalidate: vi.fn() } },
      crmActivities: { list: { invalidate: vi.fn() } },
      adminOps: { consultationRequests: { invalidate: vi.fn() } },
      leadTimeline: { invalidate: vi.fn() },
      intake: { getPacketByConsultationId: { invalidate: vi.fn() } },
      portalMessages: { listByConsultationId: { invalidate: vi.fn() } },
      reward: { getForLead: { invalidate: vi.fn() }, listPending: { invalidate: vi.fn() } },
      rewardSettlement: { partnerHistory: { invalidate: vi.fn() }, listAdjustments: { invalidate: vi.fn() } },
      partnerSettlement: { listForMonth: { invalidate: vi.fn() } },
    }),
    admin: {
      me: { useQuery: () => ({ data: { role: "president", openId: "admin-1" } }) },
      listAssignees: { useQuery: () => ({ data: [{ openId: "agent-1", name: "홍길동", role: "agent", status: "on_duty" }] }) },
      purgeLeadPii: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    systemConfigs: {
      listAgentSafe: { useQuery: () => ({ data: null }) },
    },
    pricingRules: {
      get: { useQuery: () => ({ data: null }) },
    },
    consultationLocks: {
      lockConsultation: { useMutation: () => ({ mutate: vi.fn() }) },
      unlockConsultation: { useMutation: () => ({ mutate: vi.fn() }) },
      heartbeatLock: { useMutation: () => ({ mutate: vi.fn() }) },
      forceUnlockConsultation: { useMutation: () => ({ mutate: vi.fn() }) },
    },
    crmActivities: {
      releaseLock: { useMutation: () => ({ mutate: vi.fn() }) },
      add: { useMutation: () => ({ mutate: vi.fn() }) },
      list: { useQuery: () => ({ data: [] }) },
    },
    consultationPortal: {
      getReissueStatus: { useQuery: () => ({ data: null }) },
      confirmReissue: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    adminOps: {
      leadDetail: { useQuery: () => ({ data: null }) },
      unmaskConsultationPhone: { useMutation: () => ({ mutate: vi.fn() }) },
      updateConsultationRequest: { useMutation: () => ({ mutate: vi.fn() }) },
    },
    crmDispatcher: {
      autoAssign: { useMutation: () => ({ mutate: vi.fn() }) },
      prepareSmsTemplate: { useMutation: () => ({ mutate: vi.fn() }) },
    },
    leadTimeline: {
      getTimeline: { useQuery: () => ({ data: [] }) },
      inboxLeads: { useQuery: () => ({ data: [] }) },
      scheduleCallback: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    leadInbox: {
      updateStage: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    leadMessages: {
      list: { useQuery: () => ({ data: [] }) },
      send: { useMutation: () => ({ mutate: vi.fn() }) },
    },
    portalMessages: {
      listByConsultationId: { useQuery: () => ({ data: [] }) },
      markReadByConsultationId: { useMutation: () => ({ mutate: vi.fn() }) },
      sendByConsultationId: { useMutation: () => ({ mutate: vi.fn() }) },
    },
    appointments: {
      list: { useQuery: () => ({ data: [] }) },
      issueCalendarToken: { useMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn() }) },
      saveEstimate: { useMutation: () => ({ mutate: vi.fn() }) },
    },
    products: { list: { useQuery: () => ({ data: [] }) } },
    leadReports: {
      getReports: { useQuery: () => ({ data: { funnel: [], agentPerformance: [] } }) },
      getWeeklyTrend: { useQuery: () => ({ data: {} }) },
    },
    intake: {
      getSensitiveRetentionDays: { useQuery: () => ({ data: { days: 60 } }) },
      logSensitiveCopy: { useMutation: () => ({ mutate: vi.fn() }) },
      getPacketByConsultationId: {
        useQuery: () => ({
          data: {
            isReady: true, schemaVersion: "1.0", missingKeys: [],
            hqOrderedFields: [
              { field: { key: "customerName", label: "고객명", hqOrder: 1, type: "text" }, value: "홍길동" }
            ],
          },
          isLoading: false,
        }),
      },
      updateStatus: { useMutation: () => ({ mutate: vi.fn() }) },
      revealSensitive: { useMutation: () => ({ mutate: vi.fn() }) },
      submitToHq: { useMutation: () => ({ mutate: vi.fn() }) },
      confirmHqTransferred: {
        useMutation: () => ({ mutate: mockConfirmHqTransferred, isPending: false }),
      },
      updateHqStage: { useMutation: () => ({ mutate: vi.fn() }) },
    },
    smsSend: {
      templates: { useQuery: () => ({ data: undefined, error: null, isLoading: false }) },
      preview: { useQuery: () => ({ data: undefined }) },
      send: { useMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }) },
    },
    catalog: { list: { useQuery: () => ({ data: [] }) } },
    reward: {
      getForLead: { useQuery: () => ({ data: { track: null } }) },
      listPending: { useQuery: () => ({ data: [] }) },
      request: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      approve: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      reject: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      cancel: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    rewardSettlement: {
      listAdjustments: { useQuery: () => ({ data: [] }) },
      partnerHistory: { useQuery: () => ({ data: [] }) },
      setPartnerPaid: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      cancelConfirmed: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      resolveAdjustment: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
  },
}));

describe("HOTFIX12: 상담 상세 드로어 & 인테이크 패널 검증", () => {
  const dummyLead = {
    id: "lead-1",
    customerName: "홍길동",
    phone: "010-1234-5678",
    region: "서울 강남구",
    status: "new",
    preferredTime: "오후 2시",
    assigneeId: null,
    assigneeName: null,
  };

  beforeEach(() => {
    cleanup();
    mockConfirmHqTransferred.mockClear();
    document.body.innerHTML = "<div id='root'></div>";
  });

  it("formatPreferredTime 헬퍼는 문자열/객체/null을 올바르게 처리한다", () => {
    expect(formatPreferredTime("오후 2시")).toBe("오후 2시");
    expect(formatPreferredTime({ slot: "14:00~15:00" })).toBe("14:00~15:00");
    expect(formatPreferredTime({ preferredTimeSlot: "16:00" })).toBe("16:00");
    expect(formatPreferredTime(null)).toBe("상시 가능");
    expect(formatPreferredTime(undefined)).toBe("상시 가능");
    expect(formatPreferredTime({})).toBe("상시 가능");
  });

  it("(a) body 요소의 computed style에 overflow-y: auto가 적용되어 있다", () => {
    const { container } = render(<AdminLeadDetailDrawer consultation={dummyLead} onClose={() => {}} />);
    const bodyEl = container.querySelector(".admin-drawer-body") as HTMLElement;
    expect(bodyEl).toBeDefined();
    expect(window.getComputedStyle(bodyEl).overflowY).toBe("auto");
  });

  it("(b) preferredTime 객체 입력 시 [object Object]를 출력하지 않고 시간을 표시한다", () => {
    const leadWithObjTime = { ...dummyLead, preferredTime: { slot: "14:00~15:00" } };
    const { container } = render(<AdminLeadDetailDrawer consultation={leadWithObjTime as any} onClose={() => {}} />);
    expect(container.innerHTML).not.toContain("[object Object]");
    expect(container.innerHTML).toContain("14:00~15:00");
  });

  it("(c) 버튼 라벨에 '봉투 파기'가 없고, 캡션에 '상담 기록'이 포함된다", () => {
    const { getByRole, getByText } = render(<LeadIntakePanel consultationId="lead-1" />);
    const btn = getByRole("button", { name: /본사 이관 완료 처리/i });
    expect(btn).toBeDefined();
    expect(btn.textContent).not.toContain("봉투 파기");
    const caption = getByText(/주민등록번호는 본사 접수 완료 후 야간 배치에서 자동 파기됩니다/i);
    expect(caption.textContent).toContain("상담 기록");
  });

  it("(d) 다이얼로그 확인 전에는 mutation이 호출되지 않고 확인 클릭 시 호출된다", () => {
    const { getByRole } = render(<LeadIntakePanel consultationId="lead-1" />);
    const triggerBtn = getByRole("button", { name: /본사 이관 완료 처리/i });
    fireEvent.click(triggerBtn);
    expect(mockConfirmHqTransferred).not.toHaveBeenCalled();
    const confirmBtn = screen.getByRole("button", { name: /이관 완료 확인/i });
    fireEvent.click(confirmBtn);
    expect(mockConfirmHqTransferred).toHaveBeenCalledWith({ consultationId: "lead-1" });
  });
});
