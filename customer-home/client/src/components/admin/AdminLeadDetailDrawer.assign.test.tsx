import React from "react";
(globalThis as any).React = React;
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

let currentRole = "agent";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      consultations: { invalidate: vi.fn() },
      appointments: { list: { invalidate: vi.fn() } },
      crmActivities: { list: { invalidate: vi.fn() } },
      adminOps: { consultationRequests: { invalidate: vi.fn() } },
      leadTimeline: { invalidate: vi.fn() },
      leadInbox: { list: { invalidate: vi.fn() } },
      intake: { getPacketByConsultationId: { invalidate: vi.fn() } },
      portalMessages: { listByConsultationId: { invalidate: vi.fn() } },
      reward: { getForLead: { invalidate: vi.fn() }, listPending: { invalidate: vi.fn() } },
      rewardSettlement: { partnerHistory: { invalidate: vi.fn() }, listAdjustments: { invalidate: vi.fn() } },
      partnerSettlement: { listForMonth: { invalidate: vi.fn() } },
    }),
    admin: {
      me: { useQuery: () => ({ data: { role: currentRole, openId: "user-test" } }) },
      listAssignees: {
        useQuery: () => ({
          data: [
            { openId: "agent-1", id: "agent-1", name: "김상담", role: "agent", status: "on_duty" },
            { openId: "mgr-1", id: "mgr-1", name: "박팀장", role: "manager", status: "on_duty" },
          ],
        }),
      },
      purgeLeadPii: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    consultationPortal: {
      getReissueStatus: { useQuery: () => ({ data: null }) },
      confirmReissue: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    systemConfigs: { listAgentSafe: { useQuery: () => ({ data: null }) } },
    pricingRules: { get: { useQuery: () => ({ data: null }) } },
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
    leadInbox: { updateStage: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) } },
    leadMessages: { list: { useQuery: () => ({ data: [] }) }, send: { useMutation: () => ({ mutate: vi.fn() }) } },
    portalMessages: {
      listByConsultationId: { useQuery: () => ({ data: [] }) },
      markReadByConsultationId: { useMutation: () => ({ mutate: vi.fn() }) },
      sendByConsultationId: { useMutation: () => ({ mutate: vi.fn() }) },
    },
    appointments: {
      list: { useQuery: () => ({ data: [] }) },
      issueCalendarToken: { useMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn() }) },
      saveEstimate: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    products: { list: { useQuery: () => ({ data: [] }) } },
    leadReports: { getReports: { useQuery: () => ({ data: { funnel: [], agentPerformance: [] } }) }, getWeeklyTrend: { useQuery: () => ({ data: {} }) } },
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
    },
  },
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({ t: (k: string) => k }),
}));

vi.mock("./usePiiVisibilityGuard", () => ({
  usePiiVisibilityGuard: () => ({ isBlurred: false, unblur: vi.fn(), overlayText: "" }),
}));

import { AdminLeadDetailDrawer } from "./AdminLeadDetailDrawer";

describe("AS2: AdminLeadDetailDrawer 담당자 배정 제어 UI 검증", () => {
  const dummyLead = {
    id: "lead-assign-1",
    customerName: "홍길동",
    phone: "010-1234-5678",
    status: "new",
    leadStage: "new",
    assigneeId: "agent-1",
    assigneeName: "김상담",
  };

  it("상담원(agent) 역할: 담당자 select 드롭다운 없음, 담당자 이름 텍스트만 표시", () => {
    currentRole = "agent";
    const html = renderToString(<AdminLeadDetailDrawer consultation={dummyLead} onClose={() => {}} />);
    expect(html).not.toContain('data-testid="assignee-select"');
    expect(html).not.toContain("미배정 (선택)");
    expect(html).toContain('data-testid="assignee-text-only"');
    expect(html).toContain("담당: 김상담");
    expect(html).toContain("⚡ 자동 배정");
  });

  it("상담원(agent) 역할 미배정 건: '미배정 — 내가 받기 또는 자동 배정' 안내 노출", () => {
    currentRole = "agent";
    const unassignedLead = { ...dummyLead, assigneeId: null, assigneeName: null };
    const html = renderToString(<AdminLeadDetailDrawer consultation={unassignedLead} onClose={() => {}} />);
    expect(html).not.toContain('data-testid="assignee-select"');
    expect(html).not.toContain("미배정 (선택)");
    expect(html).toContain('data-testid="assignee-text-only"');
    expect(html).toContain("미배정 — 내가 받기 또는 자동 배정");
  });

  it("팀장(manager) 역할: 담당자 select 드롭다운 표시", () => {
    currentRole = "manager";
    const html = renderToString(<AdminLeadDetailDrawer consultation={dummyLead} onClose={() => {}} />);
    expect(html).toContain('data-testid="assignee-select"');
    expect(html).toContain("미배정 (선택)");
    expect(html).not.toContain('data-testid="assignee-text-only"');
    expect(html).toContain("김상담");
  });

  it("대표(president) 역할: 담당자 select 드롭다운 표시", () => {
    currentRole = "president";
    const html = renderToString(<AdminLeadDetailDrawer consultation={dummyLead} onClose={() => {}} />);
    expect(html).toContain('data-testid="assignee-select"');
    expect(html).toContain("미배정 (선택)");
    expect(html).not.toContain('data-testid="assignee-text-only"');
  });
});
