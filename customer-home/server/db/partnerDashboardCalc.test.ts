import { describe, expect, it } from "vitest";
import { maskName } from "../../shared/pii.js";
import {
  classifySource,
  kstDayStart,
  kstMonthStart,
  kstWeekStart,
  kstWeekdayIndex,
  summarizeApplicants,
  toMs,
  waitingStep,
  type ApplicantRow,
} from "./partnerDashboardCalc.js";

const NOW = Date.UTC(2026, 10, 19, 3, 0, 0); // KST 2026-11-19 목요일 12:00
const HOUR_MS = 3600_000;
const DAY_MS = 86_400_000;

describe("partnerDashboardCalc", () => {
  it("KST 날짜/주/월 시작 및 요일 인덱스를 정확히 계산한다", () => {
    expect(kstDayStart(NOW)).toBe(Date.UTC(2026, 10, 18, 15, 0, 0));
    expect(kstWeekStart(NOW)).toBe(Date.UTC(2026, 10, 15, 15, 0, 0));
    expect(kstMonthStart(NOW)).toBe(Date.UTC(2026, 9, 31, 15, 0, 0));
    expect(kstWeekdayIndex(NOW)).toBe(3);
    expect(kstWeekdayIndex(Date.UTC(2026, 10, 22, 14, 59, 59))).toBe(6);
    expect(kstWeekdayIndex(Date.UTC(2026, 10, 22, 15, 0, 0))).toBe(0);
  });

  it("toMs 는 다양한 입력을 밀리초 또는 null 로 변환한다", () => {
    expect(toMs({ toMillis: () => 5 })).toBe(5);
    expect(toMs(new Date(7))).toBe(7);
    expect(toMs("1970-01-01T00:00:00.010Z")).toBe(10);
    expect(toMs(3)).toBe(3);
    expect(toMs(null)).toBeNull();
    expect(toMs(undefined)).toBeNull();
    expect(toMs("x")).toBeNull();
    expect(toMs({})).toBeNull();
  });

  it("classifySource 는 utmSource 와 referralCode 를 규칙대로 분류한다", () => {
    expect(classifySource("Naver_blog", null)).toBe("네이버");
    expect(classifySource("KAKAO", null)).toBe("카카오");
    expect(classifySource("ig", null)).toBe("인스타그램");
    expect(classifySource("instagram_ad", null)).toBe("인스타그램");
    expect(classifySource("insta", null)).toBe("인스타그램");
    expect(classifySource("Insta_story", null)).toBe("인스타그램");
    expect(classifySource("google", null)).toBe("구글");
    expect(classifySource("YouTube", null)).toBe("유튜브");
    expect(classifySource("danggeun", null)).toBe("danggeun");
    expect(classifySource("", "ABC123")).toBe("장팀장 소개 링크");
    expect(classifySource(undefined, "ABC123")).toBe("장팀장 소개 링크");
    expect(classifySource(undefined, undefined)).toBe("직접·알 수 없음");
    expect(classifySource("  ", "")).toBe("직접·알 수 없음");
  });

  it("waitingStep 은 상태와 연락 기록에 따라 단계를 반환한다", () => {
    expect(waitingStep({ status: "new" })).toBe("not_contacted");
    expect(waitingStep({ status: "new", firstContactAt: 1 })).toBe("contacted");
    expect(waitingStep({ status: "new", lastContactedAt: 1 })).toBe("contacted");
    expect(waitingStep({ status: "contacted" })).toBe("contacted");
    expect(waitingStep({ status: "qualified" })).toBe("guiding");
    expect(waitingStep({ status: "closed" })).toBe("other");
    expect(waitingStep({})).toBe("other");
  });

  it("summarizeApplicants 는 6건 픽스처를 정확히 집계하고 이름을 마스킹한다", () => {
    const rows: ApplicantRow[] = [
      {
        id: "a",
        partnerApprovalStatus: "pending",
        status: "new",
        createdAtMs: NOW - 2 * HOUR_MS,
        name: "테스트가",
        utmSource: "naver",
      },
      {
        id: "b",
        partnerApprovalStatus: "pending",
        status: "new",
        createdAtMs: NOW - 4 * DAY_MS,
        name: "테스트나",
        referralCode: "R1",
      },
      {
        id: "c",
        partnerApprovalStatus: "pending",
        status: "contacted",
        lastContactedAt: NOW - HOUR_MS,
        createdAtMs: NOW - 1 * DAY_MS,
        nextFollowUpAtMs: NOW + 1 * DAY_MS,
      },
      {
        id: "d",
        partnerApprovalStatus: "approved",
        status: "contacted",
        createdAtMs: NOW - 10 * DAY_MS,
      },
      {
        id: "e",
        partnerApprovalStatus: "approved",
        status: "archived",
        createdAtMs: NOW - 5 * DAY_MS,
      },
      {
        id: "f",
        partnerApprovalStatus: "rejected",
        status: "closed",
        createdAtMs: NOW - 40 * DAY_MS,
      },
    ];

    const res = summarizeApplicants(rows, NOW);
    expect(res.todayNew).toBe(1);
    expect(res.weekNew).toBe(2);
    expect(res.notContacted).toBe(2);
    expect(res.oldestWaitingAt).toBe(new Date(NOW - 4 * DAY_MS).toISOString());
    expect(res.approvalPending).toBe(3);
    expect(res.activeApplicants).toBe(1);
    expect(res.waiting.map((w) => w.id)).toEqual(["b", "c", "a"]);
    expect(res.waiting[0].maskedName).toBe(maskName("테스트나"));
    expect(res.waiting[0].step).toBe("not_contacted");
    expect(res.waiting[1].step).toBe("contacted");
    expect(res.waiting[1].nextFollowUpAt).toBe(new Date(NOW + 1 * DAY_MS).toISOString());

    const json = JSON.stringify(res);
    expect(json).not.toContain("테스트가");
    expect(json).not.toContain("테스트나");

    expect(res.approved30).toBe(2);
    expect(res.sourcesTotal).toBe(5);
    expect(res.sources30).toEqual(
      expect.arrayContaining([
        { label: "네이버", count: 1 },
        { label: "장팀장 소개 링크", count: 1 },
        { label: "직접·알 수 없음", count: 3 },
      ]),
    );
    expect(res.weekday.thisWeek).toEqual([0, 0, 1, 1, 0, 0, 0]);
    expect(res.weekday.lastWeek).toEqual([1, 0, 0, 0, 0, 1, 1]);
  });

  it("유입 경로가 6개 이상이면 상위 5개 + 기타로 묶는다", () => {
    const rows: ApplicantRow[] = [
      { id: "1", createdAtMs: NOW, utmSource: "s1" },
      { id: "2", createdAtMs: NOW, utmSource: "s1" },
      { id: "3", createdAtMs: NOW, utmSource: "s1" },
      { id: "4", createdAtMs: NOW, utmSource: "s2" },
      { id: "5", createdAtMs: NOW, utmSource: "s3" },
      { id: "6", createdAtMs: NOW, utmSource: "s4" },
      { id: "7", createdAtMs: NOW, utmSource: "s5" },
      { id: "8", createdAtMs: NOW, utmSource: "s6" },
      { id: "9", createdAtMs: NOW, utmSource: "s7" },
    ];
    const res = summarizeApplicants(rows, NOW);
    expect(res.sources30).toHaveLength(6);
    expect(res.sources30[0]).toEqual({ label: "s1", count: 3 });
    expect(res.sources30[5]).toEqual({ label: "기타", count: 2 });
    expect(res.sourcesTotal).toBe(9);
  });

  it("빈 배열이면 모든 수치가 0이고 목록은 비어 있다", () => {
    const res = summarizeApplicants([], NOW);
    expect(res.todayNew).toBe(0);
    expect(res.weekNew).toBe(0);
    expect(res.notContacted).toBe(0);
    expect(res.oldestWaitingAt).toBeNull();
    expect(res.approvalPending).toBe(0);
    expect(res.activeApplicants).toBe(0);
    expect(res.waiting).toEqual([]);
    expect(res.approved30).toBe(0);
    expect(res.sources30).toEqual([]);
    expect(res.sourcesTotal).toBe(0);
    expect(res.weekday.thisWeek).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(res.weekday.lastWeek).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
});
