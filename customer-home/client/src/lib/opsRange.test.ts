import { describe, it, expect } from "vitest";
import {
  getPresetRange,
  sanitizeOpsRange,
  parseOpsQueryParams,
  buildOpsQueryString,
} from "../components/admin/ops/opsRange";
import { ymdKst } from "@shared/kst";

describe("opsRange 유틸리티", () => {
  it("KST 경계 검증: UTC 2026-10-18T15:00:00Z는 KST로 2026-10-19이다", () => {
    const d = new Date("2026-10-18T15:00:00Z");
    expect(ymdKst(d)).toBe("2026-10-19");

    const range = getPresetRange("today", d);
    expect(range.from).toBe("2026-10-19");
    expect(range.to).toBe("2026-10-19");
  });

  it("어제 프리셋 검증: 2026-10-19 기준 어제는 2026-10-18이다", () => {
    const d = new Date("2026-10-18T15:00:00Z"); // KST 2026-10-19
    const range = getPresetRange("yesterday", d);
    expect(range.from).toBe("2026-10-18");
    expect(range.to).toBe("2026-10-18");
  });

  it("이번 주 월요일 시작 검증: 2026-10-19(월요일)이면 시작일은 2026-10-19이다", () => {
    // 2026-10-19는 월요일
    const monday = new Date("2026-10-19T03:00:00Z"); // KST 12:00
    const range = getPresetRange("thisWeek", monday);
    expect(range.from).toBe("2026-10-19");
    expect(range.to).toBe("2026-10-19");

    // 2026-10-25는 일요일 -> 월요일(10-19)부터 일요일(10-25)까지
    const sunday = new Date("2026-10-25T03:00:00Z");
    const sunRange = getPresetRange("thisWeek", sunday);
    expect(sunRange.from).toBe("2026-10-19");
    expect(sunRange.to).toBe("2026-10-25");
  });

  it("이번 달 검증: 1일부터 오늘까지", () => {
    const d = new Date("2026-10-19T03:00:00Z");
    const range = getPresetRange("thisMonth", d);
    expect(range.from).toBe("2026-10-01");
    expect(range.to).toBe("2026-10-19");
  });

  it("지난 30일 검증: 오늘 포함 30일", () => {
    const d = new Date("2026-10-19T03:00:00Z");
    const range = getPresetRange("last30", d);
    expect(range.to).toBe("2026-10-19");
    expect(range.from).toBe("2026-09-20");
  });

  it("끝 < 시작 보정: 종료일이 시작일보다 앞서면 시작일로 맞춘다", () => {
    const res = sanitizeOpsRange("2026-10-15", "2026-10-10");
    expect(res.from).toBe("2026-10-15");
    expect(res.to).toBe("2026-10-15");
    expect(res.notice).toBeDefined();
  });

  it("92일 자르기: 92일 초과 시 시작일을 종료일 - 91일로 자르고 안내를 반환한다", () => {
    // 2026-01-01부터 2026-06-01까지는 약 152일
    const res = sanitizeOpsRange("2026-01-01", "2026-06-01", 92);
    expect(res.to).toBe("2026-06-01");
    // 2026-06-01 - 91 days
    const toTime = Date.parse("2026-06-01T00:00:00Z");
    const expectedFrom = new Date(toTime - 91 * 86400000).toISOString().slice(0, 10);
    expect(res.from).toBe(expectedFrom);
    expect(res.notice).toBe("조회 기간은 최대 92일까지 볼 수 있어 시작일을 조정했어요.");

    // 포함 일수 계산 확인
    const fromTime = Date.parse(`${res.from}T00:00:00Z`);
    const diff = Math.round((toTime - fromTime) / 86400000) + 1;
    expect(diff).toBe(92);
  });

  it("URL 쿼리 파싱 및 빌드 검증", () => {
    const parsed = parseOpsQueryParams("?from=2026-10-01&to=2026-10-19&branch=gangnam");
    expect(parsed.from).toBe("2026-10-01");
    expect(parsed.to).toBe("2026-10-19");
    expect(parsed.branchId).toBe("gangnam");

    const qs = buildOpsQueryString({ from: "2026-10-01", to: "2026-10-19", branchId: "b1" });
    expect(qs).toBe("?from=2026-10-01&to=2026-10-19&branch=b1");
  });
});
