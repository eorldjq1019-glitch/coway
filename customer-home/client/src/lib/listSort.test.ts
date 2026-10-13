import { describe, it, expect } from "vitest";
import {
  toMs,
  sortByDateDesc,
  sortByDateAsc,
  sortByNameKo,
  sortUpcomingFirst,
  sortMessageJobs,
} from "./listSort";

describe("listSort utils", () => {
  describe("toMs", () => {
    it("converts Date, ISO string, and numbers to milliseconds", () => {
      const d = new Date(1700000000000);
      expect(toMs(d)).toBe(1700000000000);
      expect(toMs("2026-10-13T00:00:00.000Z")).toBe(Date.parse("2026-10-13T00:00:00.000Z"));
      expect(toMs(1700000000000)).toBe(1700000000000);
    });

    it("converts Firestore Timestamps with toDate() or seconds", () => {
      const tsObj = { toDate: () => new Date(1700000000000) };
      expect(toMs(tsObj)).toBe(1700000000000);

      const secObj = { seconds: 1700000000, nanoseconds: 500000000 };
      expect(toMs(secObj)).toBe(1700000000500);
    });

    it("returns 0 for null, undefined, and unparseable values", () => {
      expect(toMs(null)).toBe(0);
      expect(toMs(undefined)).toBe(0);
      expect(toMs("not-a-date")).toBe(0);
      expect(toMs(new Date("invalid"))).toBe(0);
    });
  });

  describe("sortByDateDesc and sortByDateAsc", () => {
    it("sorts descending with mixed Date and string, keeping original immutable", () => {
      const list = [
        { id: 1, date: "2026-01-01T00:00:00.000Z" },
        { id: 2, date: new Date("2026-03-01T00:00:00.000Z") },
        { id: 3, date: "2026-02-01T00:00:00.000Z" },
      ];
      const sorted = sortByDateDesc(list, (x) => x.date);
      expect(sorted.map((x) => x.id)).toEqual([2, 3, 1]);
      expect(list.map((x) => x.id)).toEqual([1, 2, 3]);
    });

    it("sorts ascending with mixed Date and string", () => {
      const list = [
        { id: 1, date: "2026-03-01T00:00:00.000Z" },
        { id: 2, date: new Date("2026-01-01T00:00:00.000Z") },
        { id: 3, date: "2026-02-01T00:00:00.000Z" },
      ];
      const sorted = sortByDateAsc(list, (x) => x.date);
      expect(sorted.map((x) => x.id)).toEqual([2, 3, 1]);
    });
  });

  describe("sortByNameKo", () => {
    it("sorts Korean names in alphabetical order", () => {
      const list = [{ name: "홍길동" }, { name: "강감찬" }, { name: "이순신" }];
      const sorted = sortByNameKo(list, (x) => x.name);
      expect(sorted.map((x) => x.name)).toEqual(["강감찬", "이순신", "홍길동"]);
    });

    it("places null, undefined, and empty names at the very end", () => {
      const list = [
        { id: 1, name: "" },
        { id: 2, name: "박문수" },
        { id: 3, name: null },
        { id: 4, name: "김유신" },
      ];
      const sorted = sortByNameKo(list, (x) => x.name);
      expect(sorted.map((x) => x.id)).toEqual([4, 2, 1, 3]);
    });

    it("keeps original array immutable", () => {
      const original = [{ name: "나" }, { name: "가" }];
      sortByNameKo(original, (x) => x.name);
      expect(original[0].name).toBe("나");
    });
  });

  describe("sortUpcomingFirst", () => {
    it("sorts upcoming items closest first, followed by past items most recent first", () => {
      const now = 10000;
      const list = [
        { id: "past-old", time: 2000 },
        { id: "future-far", time: 18000 },
        { id: "future-near", time: 12000 },
        { id: "past-recent", time: 8000 },
      ];
      const sorted = sortUpcomingFirst(list, (x) => x.time, now);
      expect(sorted.map((x) => x.id)).toEqual([
        "future-near",
        "future-far",
        "past-recent",
        "past-old",
      ]);
    });

    it("treats now timestamp as upcoming", () => {
      const now = 5000;
      const list = [
        { id: "exact-now", time: 5000 },
        { id: "past", time: 4000 },
        { id: "future", time: 6000 },
      ];
      const sorted = sortUpcomingFirst(list, (x) => x.time, now);
      expect(sorted.map((x) => x.id)).toEqual(["exact-now", "future", "past"]);
    });

    it("keeps original array immutable", () => {
      const list = [{ time: 10 }, { time: 20 }];
      sortUpcomingFirst(list, (x) => x.time, 15);
      expect(list[0].time).toBe(10);
    });
  });

  describe("sortMessageJobs", () => {
    it("sorts active jobs by defined status priority and scheduledAt ascending", () => {
      const list = [
        { id: 1, status: "scheduled", scheduledAt: 300 },
        { id: 2, status: "failed", scheduledAt: 500 },
        { id: 3, status: "ready", scheduledAt: 200 },
        { id: 4, status: "scheduled", scheduledAt: 100 },
      ];
      const sorted = sortMessageJobs(list);
      expect(sorted.map((x) => x.id)).toEqual([2, 3, 4, 1]);
    });

    it("puts sent and cancelled jobs after active ones, with sent behind failed", () => {
      const list = [
        { id: 1, status: "sent", scheduledAt: 9000 },
        { id: 2, status: "failed", scheduledAt: 1000 },
        { id: 3, status: "cancelled", scheduledAt: 9500 },
        { id: 4, status: "ready", scheduledAt: 2000 },
      ];
      const sorted = sortMessageJobs(list);
      expect(sorted.map((x) => x.id)).toEqual([2, 4, 3, 1]);
    });

    it("keeps original array immutable", () => {
      const list = [{ status: "sent" }, { status: "failed" }];
      sortMessageJobs(list);
      expect(list[0].status).toBe("sent");
    });
  });
});
