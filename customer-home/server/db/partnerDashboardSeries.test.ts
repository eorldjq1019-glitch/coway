import { describe, expect, it } from "vitest";
import type { ApplicantRow } from "./partnerDashboardCalc.js";
import { BASE_SOURCE_LABELS, SERIES_MAX_DAYS, buildSeries, kstYmd, parseSeriesRange } from "./partnerDashboardSeries.js";

const KST = 9 * 3600_000;
const DAY = 86_400_000;
const kstMs = (ymd: string, hour = 12) => Date.parse(`${ymd}T00:00:00Z`) - KST + hour * 3600_000;
const row = (id: string, ymd: string, extra: Partial<ApplicantRow> = {}): ApplicantRow => ({
  id,
  createdAtMs: kstMs(ymd),
  partnerApprovalStatus: "pending",
  ...extra,
});

describe("parseSeriesRange", () => {
  it("KST 날짜 두 개를 시작일 0시와 날 수로 바꾼다", () => {
    const r = parseSeriesRange("2026-11-01", "2026-11-03");
    expect(r).toEqual({ fromMs: Date.parse("2026-11-01T00:00:00Z") - KST, dayCount: 3 });
    expect(parseSeriesRange("2026-11-03", "2026-11-03")?.dayCount).toBe(1);
  });

  it("형식·순서·없는 날짜·최대 길이를 어기면 null", () => {
    expect(parseSeriesRange("2026-11-3", "2026-11-05")).toBeNull();
    expect(parseSeriesRange("2026-11-05", "2026-11-01")).toBeNull();
    expect(parseSeriesRange("2026-02-30", "2026-03-01")).toBeNull();
    expect(parseSeriesRange("2023-01-01", "2026-12-31")?.dayCount).toBe(SERIES_MAX_DAYS);
    expect(parseSeriesRange("2022-12-31", "2026-12-31")).toBeNull();
  });
});

describe("buildSeries", () => {
  const range = parseSeriesRange("2026-11-01", "2026-11-03");
  if (!range) throw new Error("range");

  it("지원서는 접수일(KST) 칸에 세고, 승인은 그날 접수 중 승인된 수다", () => {
    const rows = [
      row("a", "2026-11-01"),
      row("b", "2026-11-01", { partnerApprovalStatus: "approved" }),
      row("c", "2026-11-03", { partnerApprovalStatus: "rejected" }),
      row("old", "2026-10-31"),
      { id: "nodate", createdAtMs: null },
    ];
    const s = buildSeries(rows, null, range);
    expect(s.days).toEqual(["2026-11-01", "2026-11-02", "2026-11-03"]);
    expect(s.recv).toEqual([2, 0, 1]);
    expect(s.ok).toEqual([1, 0, 0]);
    expect(s.visit).toBeNull();
    expect(s.start).toBeNull();
  });

  it("KST 자정 경계: UTC 15시는 다음 날 칸이다", () => {
    const rows = [{ id: "x", createdAtMs: Date.parse("2026-11-01T15:00:00Z"), partnerApprovalStatus: "pending" }];
    expect(buildSeries(rows, null, range).recv).toEqual([0, 1, 0]);
    expect(kstYmd(Date.parse("2026-11-01T14:59:59Z"))).toBe("2026-11-01");
  });

  it("어디서 왔나: 기본 3개는 0이어도 늘 있고 insta 는 인스타그램으로 묶인다", () => {
    const rows = [row("a", "2026-11-02", { utmSource: "insta" }), row("b", "2026-11-02", { utmSource: "naver" })];
    const s = buildSeries(rows, null, range);
    expect(s.sources.map((x) => x.label)).toEqual([...BASE_SOURCE_LABELS, "네이버"]);
    expect(s.sources[0].counts).toEqual([0, 1, 0]);
    expect(s.sources[1].counts).toEqual([0, 0, 0]);
    expect(s.sources[3].counts).toEqual([0, 1, 0]);
  });

  it("기본 3개 밖 경로가 6개 이상이면 많은 순 5개 + 기타로 묶는다", () => {
    const utms = ["s1", "s1", "s1", "s2", "s2", "s3", "s4", "s5", "s6", "s7"];
    const rows = utms.map((u, i) => row(`r${i}`, "2026-11-01", { utmSource: u }));
    const s = buildSeries(rows, null, range);
    expect(s.sources).toHaveLength(BASE_SOURCE_LABELS.length + 6);
    expect(s.sources[3]).toEqual({ label: "s1", counts: [3, 0, 0] });
    expect(s.sources[8]).toEqual({ label: "기타", counts: [2, 0, 0] });
  });

  it("방문은 그날 고유 sid 수, 쓰기 시작은 apply_start 를 보낸 고유 sid 수", () => {
    const t = kstMs("2026-11-02");
    const events = [
      { sid: "s1", ts: t, type: "page_view", name: "page_view" },
      { sid: "s1", ts: t + 1000, type: "page_view", name: "page_view" },
      { sid: "s2", ts: t, type: "event", name: "apply_start" },
      { sid: "s2", ts: t + 5, type: "apply_start", name: "x" },
      { sid: "s3", ts: kstMs("2026-11-03"), type: "page_view", name: "page_view" },
      { sid: "s9", ts: t + 3 * DAY, type: "page_view", name: "page_view" },
    ];
    const s = buildSeries([], events, range);
    expect(s.visit).toEqual([0, 2, 1]);
    expect(s.start).toEqual([0, 1, 0]);
  });
});

describe("kstYmd", () => {
  it("UTC 시각을 KST 날짜로 바꾼다(자정 경계·연말·윤년 아닌 2월)", () => {
    expect(kstYmd(Date.UTC(2026, 10, 21, 14, 59, 59))).toBe("2026-11-21");
    expect(kstYmd(Date.UTC(2026, 10, 21, 15, 0, 0))).toBe("2026-11-22");
    expect(kstYmd(Date.UTC(2025, 11, 31, 15, 0, 0))).toBe("2026-01-01");
    expect(kstYmd(Date.UTC(2026, 1, 28, 15, 0, 0))).toBe("2026-03-01");
  });
});
