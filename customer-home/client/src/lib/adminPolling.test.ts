// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import fs from "fs";
import path from "path";
import {
  usePollInterval,
  ADMIN_POLL_INTERVALS,
} from "./adminPolling";
import {
  setAdminIdleForTest,
  resetAdminIdleState,
} from "./adminIdle";

describe("adminPolling 공통 폴링 헬퍼", () => {
  beforeEach(() => {
    resetAdminIdleState();
  });

  it("active 상태에서는 기본 baseMs 간격을 반환한다", () => {
    setAdminIdleForTest(false);
    const { result } = renderHook(() => usePollInterval(60000));
    expect(result.current).toBe(60000);
  });

  it("idle 상태에서는 일반 폴링의 경우 false를 반환하여 멈춘다", () => {
    setAdminIdleForTest(true);
    const { result } = renderHook(() => usePollInterval(60000));
    expect(result.current).toBe(false);
  });

  it("자리 비움(idle)이어도 필수 옵션(essential: true)이 있으면 간격을 그대로 유지한다 (새 상담 감지·알림 종)", () => {
    setAdminIdleForTest(true);

    // 알림 종 (120,000ms, 필수)
    const { result: bellResult } = renderHook(() =>
      usePollInterval(ADMIN_POLL_INTERVALS.NOTIFICATION_BELL, { essential: true })
    );
    expect(bellResult.current).toBe(120000);

    // 새 상담 목록 (60,000ms, 필수)
    const { result: leadResult } = renderHook(() =>
      usePollInterval(ADMIN_POLL_INTERVALS.LEAD_INBOX_LIST, { essential: true })
    );
    expect(leadResult.current).toBe(60000);
  });

  it("사람이 직접 켠 자동 갱신(userEnabled: true)은 idle을 무시하고 폴링을 유지한다", () => {
    setAdminIdleForTest(true);

    const { result } = renderHook(() =>
      usePollInterval(ADMIN_POLL_INTERVALS.DASHBOARD_METRICS, {
        enabled: true,
        userEnabled: true,
      })
    );
    expect(result.current).toBe(120000);
  });

  it("enabled가 false이면 active/idle 여부와 무관하게 false를 반환한다", () => {
    setAdminIdleForTest(false);
    const { result: activeDisabled } = renderHook(() =>
      usePollInterval(60000, { enabled: false })
    );
    expect(activeDisabled.current).toBe(false);

    setAdminIdleForTest(true);
    const { result: idleDisabled } = renderHook(() =>
      usePollInterval(60000, { enabled: false, essential: true })
    );
    expect(idleDisabled.current).toBe(false);
  });

  it("화면별 간격 상수(ADMIN_POLL_INTERVALS)가 계약 명세와 정확히 일치한다", () => {
    expect(ADMIN_POLL_INTERVALS.NOTIFICATION_BELL).toBe(120000); // 2분
    expect(ADMIN_POLL_INTERVALS.AGENT_STATUS).toBe(300000);      // 5분
    expect(ADMIN_POLL_INTERVALS.FEATURE_FLAGS).toBe(900000);     // 15분
    expect(ADMIN_POLL_INTERVALS.DASHBOARD_METRICS).toBe(120000); // 2분
    expect(ADMIN_POLL_INTERVALS.DASHBOARD_REQUESTS).toBe(60000); // 60초
    expect(ADMIN_POLL_INTERVALS.DASHBOARD_USERS).toBe(120000);   // 2분
    expect(ADMIN_POLL_INTERVALS.RADAR_BOARD).toBe(120000);       // 2분
    expect(ADMIN_POLL_INTERVALS.LEAD_INBOX_LIST).toBe(60000);    // 60초
    expect(ADMIN_POLL_INTERVALS.LEAD_INBOX_LIVE).toBe(15000);    // 15초
    expect(ADMIN_POLL_INTERVALS.SYSTEM_STATUS).toBe(300000);     // 5분
    expect(ADMIN_POLL_INTERVALS.HANDOVER_NOTES).toBe(300000);    // 5분
    expect(ADMIN_POLL_INTERVALS.PORTAL_MESSAGES).toBe(120000);   // 2분
    expect(ADMIN_POLL_INTERVALS.PORTAL_REISSUE).toBe(120000);    // 2분
  });

  it("성과 리포트 화면(AdminReports.tsx)에 폴링 refetchInterval 설정이 없음을 검증한다", () => {
    const filePath = path.resolve(__dirname, "../pages/AdminReports.tsx");
    const content = fs.readFileSync(filePath, "utf8");

    // reportsQuery와 trendQuery 호출부에 refetchInterval 속성이 없어야 함
    expect(content).not.toMatch(/reportsQuery\s*=\s*trpc\.leadReports\.getReports\.useQuery\([^)]*refetchInterval\s*:/);
    expect(content).not.toMatch(/trendQuery\s*=\s*trpc\.leadReports\.getWeeklyTrend\.useQuery\([^)]*refetchInterval\s*:/);
  });

  it("AdminNavAccordion.tsx에 useFeatureFlags나 useQuery 호출이 없어 플래그 관찰자가 1개로 축소되었음을 검증한다", () => {
    const filePath = path.resolve(__dirname, "../components/admin/AdminNavAccordion.tsx");
    const content = fs.readFileSync(filePath, "utf8");

    expect(content).not.toContain("useFeatureFlags");
    expect(content).not.toContain("useQuery");
    // 대신 FlagContext를 소비해야 함
    expect(content).toContain("FlagContext");
  });
});
