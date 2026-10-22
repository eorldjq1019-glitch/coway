import { describe, it, expect, vi } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { fetchLeadInboxPage } from "./leadInboxPage.js";

function parseDateMs(val: any): number {
  if (!val) return 0;
  if (typeof val.toMillis === "function") return val.toMillis();
  if (typeof val.toDate === "function") return val.toDate().getTime();
  if (val instanceof Date) return val.getTime();
  const d = new Date(val);
  return isNaN(d.getTime()) ? 0 : d.getTime();
}

function createMockQuery(allDocs: any[]) {
  let startAfterCursor: { updatedAt: any; id?: string } | null = null;
  let limitCount: number | null = null;

  const query: any = {
    _docs: allDocs,
    orderBy: vi.fn(() => query),
    where: vi.fn(() => query),
    startAfter: vi.fn((...args: any[]) => {
      if (args.length === 1 && typeof args[0] === "object") {
        startAfterCursor = { updatedAt: args[0].data?.()?.updatedAt, id: args[0].id };
      } else if (args.length >= 2) {
        startAfterCursor = { updatedAt: args[0], id: args[1] };
      }
      return query;
    }),
    limit: vi.fn((n: number) => {
      limitCount = n;
      return query;
    }),
    get: vi.fn(async () => {
      let filtered = [...allDocs];
      if (startAfterCursor?.id) {
        const idx = filtered.findIndex((d) => d.id === startAfterCursor!.id);
        if (idx >= 0) {
          filtered = filtered.slice(idx + 1);
        }
      }
      if (limitCount !== null) {
        filtered = filtered.slice(0, limitCount);
      }
      return {
        docs: filtered,
        size: filtered.length,
        empty: filtered.length === 0,
      };
    }),
  };
  return query;
}

const mkDoc = (id: string, updatedAt: any, extra: Record<string, any> = {}) => ({
  id,
  data: () => ({ updatedAt, ...extra }),
});

describe("server/db/leadInboxPage.ts — 페이징 & 채움 루프", () => {
  it("① 650건(updatedAt 전부 같은 값 포함)을 pageSize 100으로 끝까지 받으면 합계 650·중복 0·누락 0, 마지막 hasMore=false", async () => {
    const fixedTs = Timestamp.fromDate(new Date("2026-10-22T10:00:00.000Z"));
    const allDocs = Array.from({ length: 650 }, (_, i) => mkDoc(`lead-${String(i).padStart(4, "0")}`, fixedTs));
    const baseQuery = createMockQuery(allDocs);

    const received: any[] = [];
    let cursor: { updatedAt: string; id: string } | null = null;
    let hasMore = true;
    let iterations = 0;

    while (hasMore && iterations < 20) {
      iterations++;
      const res = await fetchLeadInboxPage({
        baseQuery,
        cursor,
        pageSize: 100,
      });
      received.push(...res.docs);
      cursor = res.nextCursor;
      hasMore = res.hasMore;
    }

    expect(received.length).toBe(650);
    const ids = received.map((d) => d.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(650);
    expect(hasMore).toBe(false);
    expect(cursor).toBeNull();
  });

  it("② 300번째·301번째 updatedAt 동일 → 경계 중복·누락 0", async () => {
    const tSame = Timestamp.fromDate(new Date("2026-10-22T12:00:00.000Z"));
    const allDocs = Array.from({ length: 400 }, (_, i) => {
      // 300번째(index 299)와 301번째(index 300) 동일한 시각
      const ts = i === 299 || i === 300 ? tSame : Timestamp.fromMillis(2000000000000 - i * 1000);
      return mkDoc(`lead-${i}`, ts);
    });
    const baseQuery = createMockQuery(allDocs);

    const page1 = await fetchLeadInboxPage({ baseQuery, pageSize: 300 });
    expect(page1.docs.length).toBe(300);
    expect(page1.hasMore).toBe(true);
    expect(page1.nextCursor?.id).toBe("lead-299");

    const page2 = await fetchLeadInboxPage({ baseQuery, cursor: page1.nextCursor, pageSize: 100 });
    expect(page2.docs.length).toBe(100);
    expect(page2.docs[0].id).toBe("lead-300");

    const combined = [...page1.docs, ...page2.docs];
    const uniqueIds = new Set(combined.map((d) => d.id));
    expect(uniqueIds.size).toBe(400);
  });

  it("③ 한 번에 300건 읽었는데 keep 통과가 250건 → 첫 페이지 100건, 다음 호출이 101~200번째 통과 건을 정확히 이어 받음(읽고 버린 건 영구 누락 0)", async () => {
    // 300개 중 250개만 keep 통과 (i % 6 !== 0)
    const allDocs = Array.from({ length: 300 }, (_, i) =>
      mkDoc(`doc-${i}`, Timestamp.fromMillis(1000000 - i), { keepMe: i % 6 !== 0 })
    );
    const expectedKept = allDocs.filter((d) => d.data().keepMe);
    expect(expectedKept.length).toBe(250);

    const baseQuery = createMockQuery(allDocs);
    const keep = (doc: any) => doc.data().keepMe === true;

    const page1 = await fetchLeadInboxPage({ baseQuery, pageSize: 100, keep });
    expect(page1.docs.length).toBe(100);
    expect(page1.docs.map((d) => d.id)).toEqual(expectedKept.slice(0, 100).map((d) => d.id));
    expect(page1.hasMore).toBe(true);

    const page2 = await fetchLeadInboxPage({ baseQuery, cursor: page1.nextCursor, pageSize: 100, keep });
    expect(page2.docs.length).toBe(100);
    expect(page2.docs.map((d) => d.id)).toEqual(expectedKept.slice(100, 200).map((d) => d.id));
    expect(page2.hasMore).toBe(true);

    const page3 = await fetchLeadInboxPage({ baseQuery, cursor: page2.nextCursor, pageSize: 100, keep });
    expect(page3.docs.length).toBe(50);
    expect(page3.docs.map((d) => d.id)).toEqual(expectedKept.slice(200, 250).map((d) => d.id));
    expect(page3.hasMore).toBe(false);
  });

  it("④ 처음 1,300건 중 1,250건이 keep=false → scanCapped=true, 이어 받기로 나머지 통과 건 모두 회수", async () => {
    // 1300개 중 처음 1200개에서 20개만 keep=true (4회 1200개 상한 도달 시점까지 20개만 수집)
    // 1201~1300에서 30개 keep=true -> 총 50개 keep=true
    const allDocs = Array.from({ length: 1300 }, (_, i) => {
      const keepMe = i < 1200 ? i % 60 === 0 : i % 3 === 0;
      return mkDoc(`scan-${i}`, Timestamp.fromMillis(5000000 - i), { keepMe });
    });
    const expectedKept = allDocs.filter((d) => d.data().keepMe);

    const baseQuery = createMockQuery(allDocs);
    const keep = (doc: any) => doc.data().keepMe === true;

    // 첫 호출: 4회 루프(=1200건) 검사 후 targetPageSize 100을 못 채웠으므로 scanCapped: true
    const page1 = await fetchLeadInboxPage({ baseQuery, pageSize: 100, keep });
    expect(page1.scanCapped).toBe(true);
    expect(page1.hasMore).toBe(true);
    expect(page1.nextCursor?.id).toBe("scan-1199");
    expect(page1.docs.length).toBe(20);

    // 이어받기 호출: 1200번째 다음부터 검사
    const page2 = await fetchLeadInboxPage({ baseQuery, cursor: page1.nextCursor, pageSize: 100, keep });
    expect(page2.scanCapped).toBe(false);
    expect(page2.hasMore).toBe(false);

    const allRecovered = [...page1.docs, ...page2.docs];
    expect(allRecovered.map((d) => d.id)).toEqual(expectedKept.map((d) => d.id));
  });

  it("⑤ 결과 0건 → nextCursor null·hasMore false", async () => {
    const baseQuery = createMockQuery([]);
    const res = await fetchLeadInboxPage({ baseQuery, pageSize: 100 });
    expect(res.docs).toEqual([]);
    expect(res.nextCursor).toBeNull();
    expect(res.hasMore).toBe(false);
    expect(res.scanCapped).toBe(false);
  });

  it("⑥ updatedAt 이 문자열·없음인 문서가 섞여도 예외 없음", async () => {
    const mixedDocs = [
      mkDoc("m1", "2026-10-22T09:00:00.000Z"),
      mkDoc("m2", null),
      mkDoc("m3", undefined),
      mkDoc("m4", 1729584000000),
      mkDoc("m5", new Date("2026-10-22T08:00:00.000Z")),
    ];
    const baseQuery = createMockQuery(mixedDocs);
    const res = await fetchLeadInboxPage({ baseQuery, pageSize: 3 });
    expect(res.docs.length).toBe(3);
    expect(res.hasMore).toBe(true);
    expect(typeof res.nextCursor?.updatedAt).toBe("string");
    expect(res.nextCursor?.id).toBe("m3");
  });
});
