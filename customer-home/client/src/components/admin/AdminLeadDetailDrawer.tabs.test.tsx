import React from "react";
(globalThis as any).React = React;
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const mockSaveEstimateMutate = vi.fn();
const mockSaveEstimateUseMutation = vi.fn(() => ({
  mutate: mockSaveEstimateMutate,
  mutateAsync: vi.fn().mockResolvedValue({ id: "est-1" }),
  isPending: false,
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
      purgeLeadPii: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    consultationPortal: {
      getReissueStatus: { useQuery: () => ({ data: null }) },
      confirmReissue: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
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
      list: { useQuery: () => ({ data: [{ id: "app-1", consultationId: "lead-1", customerName: "테스트", date: "2026-09-10", time: "14:00", status: "confirmed" }] }) },
      issueCalendarToken: { useMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn() }) },
      saveEstimate: { useMutation: () => mockSaveEstimateUseMutation() },
    },
    products: {
      list: { useQuery: () => ({ data: [] }) },
    },
    leadReports: {
      getReports: { useQuery: () => ({ data: { funnel: [], agentPerformance: [] } }) },
      getWeeklyTrend: { useQuery: () => ({ data: {} }) },
    },
    intake: {
      getSensitiveRetentionDays: { useQuery: () => ({ data: { days: 60 } }) },
      logSensitiveCopy: { useMutation: () => ({ mutate: vi.fn() }) },
      getPacketByConsultationId: { useQuery: () => ({ data: null, isLoading: false }) },
      updateStatus: { useMutation: () => ({ mutate: vi.fn() }) },
      revealSensitive: { useMutation: () => ({ mutate: vi.fn() }) },
      submitToHq: { useMutation: () => ({ mutate: vi.fn() }) },
      confirmHqTransferred: { useMutation: () => ({ mutate: vi.fn() }) },
      updateHqStage: { useMutation: () => ({ mutate: vi.fn() }) },
    },
    smsSend: {
      templates: { useQuery: () => ({ data: undefined, error: null, isLoading: false }) },
      preview: { useQuery: () => ({ data: undefined }) },
      send: { useMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }) },
    },
    catalog: {
      list: { useQuery: () => ({ data: [] }) },
    },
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

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

import { AdminLeadDetailDrawer } from "./AdminLeadDetailDrawer";
import { EstimateEditor } from "./EstimateEditor";

describe("M42a: AdminLeadDetailDrawer 3탭 및 견적 저장 연동 검증", () => {
  const dummyConsultation = {
    id: "lead-1",
    customerName: "홍길동",
    phone: "01012345678",
    region: "서울 강남구",
    status: "new",
    preferredTime: "오후 2시",
    assigneeId: null,
    assigneeName: null,
  };

  it("1. 드로어 초기 렌더 시 3개 탭(인테이크, 견적, 예약)이 모두 포함된다", () => {
    const html = renderToString(
      <AdminLeadDetailDrawer consultation={dummyConsultation} onClose={() => {}} />
    );

    expect(html).toContain("인테이크");
    expect(html).toContain("견적");
    expect(html).toContain("예약");
    expect(html).toContain("홍길동");
    expect(html).toContain("고객 상담 관리");
  });

  it("2. EstimateEditor 저장 시 appointments.saveEstimate 뮤테이션을 호출한다", () => {
    mockSaveEstimateMutate.mockClear();

    const editorHtml = renderToString(
      <EstimateEditor consultationId="lead-1" initialMonthlyTotal={39900} initialTerm={36} />
    );

    expect(editorHtml).toContain("39,900");
    expect(mockSaveEstimateUseMutation).toHaveBeenCalled();
  });
});
