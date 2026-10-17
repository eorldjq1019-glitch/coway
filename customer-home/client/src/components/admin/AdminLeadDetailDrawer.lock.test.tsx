import React from "react";
(globalThis as any).React = React;
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

let fired = false;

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
      lockConsultation: { useMutation: (o: any) => { if (!fired) { fired = true; o?.onError?.({ message: "이미 다른 상담원(김상담)이 선점 중입니다.", data: { code: "CONFLICT" } }); } return { mutate: vi.fn() }; } },
      unlockConsultation: { useMutation: (o: any) => { if (!fired) { fired = true; o?.onError?.({ message: "이미 다른 상담원(김상담)이 선점 중입니다.", data: { code: "CONFLICT" } }); } return { mutate: vi.fn() }; } },
      heartbeatLock: { useMutation: () => ({ mutate: vi.fn() }) },
      forceUnlockConsultation: { useMutation: (o: any) => { if (!fired) { fired = true; o?.onError?.({ message: "이미 다른 상담원(김상담)이 선점 중입니다.", data: { code: "CONFLICT" } }); } return { mutate: vi.fn() }; } },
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
      saveEstimate: { useMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }) },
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

describe("잠금 충돌 표시", () => {
  it("CONFLICT 오류 → 잠금 띠에 상담원 이름, 담당 select disabled", () => {
    const html = renderToString(<AdminLeadDetailDrawer consultation={{ id: "lead-1", customerName: "홍길동", phone: "01012345678", status: "new" }} onClose={() => {}} />);
    expect(html).toContain("김상담");
    expect(html).toContain("상담 진행 중입니다");
    expect(html).toMatch(/<select[^>]*disabled/);
  });
});