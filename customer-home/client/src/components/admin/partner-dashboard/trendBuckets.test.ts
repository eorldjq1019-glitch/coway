import { describe, expect, it } from "vitest";
import {
  addDays,
  bucketSpan,
  daysBetween,
  kstTodayYmd,
  makeBuckets,
  mondayOf,
  requestRange,
  sumGroups,
  validateRange,
} from "./trendBuckets";
import { buildTrendItems } from "./trendItems";

const TODAY = "2026-11-22";
const R14 = { from: "2026-11-09", to: "2026-11-22" };
const daysOf = (r: { from: string; to: string }) =>
  Array.from({ length: daysBetween(r.from, r.to) + 1 }, (_, i) => addDays(r.from, i));

describe("trendBuckets 날짜 계산", () => {
  it("KST 오늘·더하기·사이 날 수·월요일", () => {
    expect(kstTodayYmd(Date.UTC(2026, 10, 21, 15, 0, 0))).toBe("2026-11-22");
    expect(kstTodayYmd(Date.UTC(2026, 10, 21, 14, 59, 0))).toBe("2026-11-21");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-11-09", "2026-11-22")).toBe(13);
    expect(mondayOf("2026-11-22")).toBe("2026-11-16");
    expect(mondayOf("2026-11-16")).toBe("2026-11-16");
  });

  it("requestRange 는 보여줄 기간과 직전 기간을 함께 요청한다", () => {
    expect(requestRange("day", TODAY, R14)).toEqual({ from: "2026-09-24", to: TODAY });
    expect(requestRange("week", TODAY, R14)).toEqual({ from: "2026-06-08", to: TODAY });
    expect(requestRange("month", TODAY, R14)).toEqual({ from: "2024-12-01", to: TODAY });
    expect(requestRange("year", TODAY, R14)).toEqual({ from: "2023-01-01", to: TODAY });
    expect(requestRange("range", TODAY, R14)).toEqual({ from: "2026-10-26", to: TODAY });
  });

  it("validateRange 는 빈 값·순서·미래·730일 초과를 막는다", () => {
    expect(validateRange({ from: "", to: TODAY }, TODAY)).toBe("missing");
    expect(validateRange({ from: "2026-11-10", to: "2026-11-09" }, TODAY)).toBe("order");
    expect(validateRange({ from: "2026-11-10", to: "2026-11-23" }, TODAY)).toBe("future");
    expect(validateRange({ from: "2024-11-22", to: TODAY }, TODAY)).toBe("tooLong");
    expect(validateRange({ from: "2024-11-23", to: TODAY }, TODAY)).toBeNull();
    expect(validateRange(R14, TODAY)).toBeNull();
  });
});

describe("makeBuckets 묶기", () => {
  it("일: 최근 30일 + 직전 30일", () => {
    const days = daysOf(requestRange("day", TODAY, R14));
    const b = makeBuckets(days, "day");
    expect(b.labels.length).toBe(30);
    expect(b.labels[0]).toBe("10/24");
    expect(b.labels[29]).toBe("11/22");
    expect(b.cur[29]).toEqual([59]);
    expect(b.prev?.length).toBe(30);
    expect(b.prev?.[0]).toEqual([0]);
    expect(b.weekly).toBe(false);
  });

  it("주: 월요일 기준 12주 + 직전 12주, 마지막 주는 이번 주", () => {
    const days = daysOf(requestRange("week", TODAY, R14));
    const b = makeBuckets(days, "week");
    expect(b.labels.length).toBe(12);
    expect(b.labels[11]).toBe("11/16 주");
    expect(b.cur[11].length).toBe(7);
    expect(b.prev?.length).toBe(12);
  });

  it("월: 12개월 + 직전 12개월", () => {
    const days = daysOf(requestRange("month", TODAY, R14));
    const b = makeBuckets(days, "month");
    expect(b.labels.length).toBe(12);
    expect(b.labels[0]).toBe("25.12");
    expect(b.labels[11]).toBe("26.11");
    expect(b.prev?.length).toBe(12);
  });

  it("연: 4년을 나란히, 직전 기간 없음", () => {
    const days = daysOf(requestRange("year", TODAY, R14));
    const b = makeBuckets(days, "year");
    expect(b.labels).toEqual(["2023년", "2024년", "2025년", "2026년"]);
    expect(b.prev).toBeNull();
  });

  it("기간 14일: 하루씩, 앞 절반이 직전 기간", () => {
    const days = daysOf(requestRange("range", TODAY, R14));
    const b = makeBuckets(days, "range");
    expect(b.weekly).toBe(false);
    expect(b.labels.length).toBe(14);
    expect(b.labels[0]).toBe("11/9");
    expect(b.cur[0]).toEqual([14]);
    expect(b.prev?.[0]).toEqual([0]);
  });

  it("기간 100일: 7일씩 묶고 마지막 묶음은 2일", () => {
    const r = { from: addDays(TODAY, -99), to: TODAY };
    const days = daysOf(requestRange("range", TODAY, r));
    const b = makeBuckets(days, "range");
    expect(b.weekly).toBe(true);
    expect(b.cur.length).toBe(15);
    expect(b.cur[14].length).toBe(2);
    expect(b.prev?.length).toBe(15);
    expect(b.labels[0]).toBe(`${Number(r.from.slice(5, 7))}/${Number(r.from.slice(8, 10))}~`);
  });

  it("sumGroups·bucketSpan", () => {
    expect(sumGroups([[0, 1], [2]], [1, 2, 3])).toEqual([3, 3]);
    const days = daysOf(R14);
    expect(bucketSpan(days, [[0, 1], [2, 13]])).toEqual({ from: "2026-11-09", to: "2026-11-22" });
    expect(bucketSpan(days, null)).toBeNull();
  });
});

describe("buildTrendItems 항목", () => {
  const range = requestRange("range", TODAY, R14);
  const days = daysOf(range);
  const n = days.length;
  const fill = (v: number) => new Array<number>(n).fill(v);
  const b = makeBuckets(days, "range");

  it("방문 숫자가 없으면(지점 권한) 방문·쓰기 시작 합계는 null, 그만둔 사람도 null", () => {
    const res = buildTrendItems(
      { days, visit: null, start: null, recv: fill(1), ok: fill(0), sources: [{ label: "인스타그램", counts: fill(1) }] },
      b,
      false,
    );
    expect(res.funnel.map((f) => f.key)).toEqual(["visit", "start", "recv", "ok"]);
    expect(res.funnel[0].total).toBeNull();
    expect(res.funnel[0].values).toBeNull();
    expect(res.funnel[2].total).toBe(14);
    expect(res.funnel[2].prev).toBeNull();
    expect(res.dropoff).toBeNull();
    expect(res.sources[0].key).toBe("src:인스타그램");
    expect(res.sources[0].desc).toContain("인스타그램");
  });

  it("겹쳐 보기면 직전 값이 붙고, 그만둔 사람 = 쓰기 시작 − 제출(0 아래로 안 내려감)", () => {
    const res = buildTrendItems(
      { days, visit: fill(5), start: fill(2), recv: fill(1), ok: fill(0), sources: [{ label: "naver", counts: fill(0) }] },
      b,
      true,
    );
    expect(res.funnel[1].total).toBe(28);
    expect(res.funnel[1].prev?.length).toBe(14);
    expect(res.dropoff).toBe(14);
    expect(res.sources[0].desc).toContain("utm");
    const low = buildTrendItems({ days, visit: fill(0), start: fill(0), recv: fill(1), ok: fill(0), sources: [] }, b, false);
    expect(low.dropoff).toBe(0);
  });
});
