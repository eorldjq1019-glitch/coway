import { describe, it, expect, vi, beforeEach } from "vitest";

// In-memory mock stores
const mockPromoLinks = new Map<string, any>();
const mockPromoLinkNames = new Map<string, any>();
const mockConsultations = new Map<string, any>();
const mockActivities = new Map<string, any>();
const mockAuditLogs: any[] = [];
const mockCapturedErrors: Array<{ error: unknown; context?: Record<string, unknown> }> = [];
let writeCount = 0;
let countQueriesCount = 0;
let docReadQueriesCount = 0;

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: vi.fn(async (error: unknown, context?: Record<string, unknown>) => {
    mockCapturedErrors.push({ error, context });
  }),
}));

import { appRouter } from "./routers.js";

const h = vi.hoisted(() => ({ grants: null as unknown }));
vi.mock("./db/roleMenuPerms.js", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  getRoleMenuGrants: async () => ({ grants: h.grants, version: 0, degraded: false }),
}));

vi.mock("./_core/firestore.js", () => {
  const collectionHandler = (colName: string) => {
    let filters: Array<{ field: string; op: string; value: any }> = [];

    const queryObj: any = {
      where: (field: string, op: string, value: any) => {
        filters.push({ field, op, value });
        return queryObj;
      },
      limit: (_n: number) => queryObj,
      orderBy: (_field: string, _dir?: string) => queryObj,
      count: () => ({
        get: async () => {
          countQueriesCount++;
          for (const f of filters) {
            if (f.value === "error-slug" || f.value === "crash-slug") {
              throw new Error("Simulated Firestore aggregate count failure");
            }
          }
          if (colName === "consultationRequests") {
            let docs = Array.from(mockConsultations.values());
            for (const f of filters) {
              if (f.field === "source.landingSlug" && f.op === "==") {
                docs = docs.filter(
                  (d) => d?.source && typeof d.source === "object" && d.source.landingSlug === f.value
                );
              }
            }
            return { data: () => ({ count: docs.length }) };
          }
          if (colName === "consultationActivities") {
            let docs = Array.from(mockActivities.values());
            for (const f of filters) {
              if (f.field === "type" && f.op === "==") {
                docs = docs.filter((d) => d?.type === f.value);
              }
              if (f.field === "metadataJson.source.landingSlug" && f.op === "==") {
                docs = docs.filter(
                  (d) =>
                    d?.metadataJson?.source &&
                    typeof d.metadataJson.source === "object" &&
                    d.metadataJson.source.landingSlug === f.value
                );
              }
            }
            return { data: () => ({ count: docs.length }) };
          }
          return { data: () => ({ count: 0 }) };
        },
      }),
      doc: (id: string) => {
        const getStore = () =>
          colName === "promoLinks"
            ? mockPromoLinks
            : colName === "promoLinkNames"
              ? mockPromoLinkNames
              : mockConsultations;

        return {
          id,
          get: async () => {
            const store = getStore();
            return {
              exists: store.has(id),
              id,
              data: () => store.get(id),
            };
          },
          create: async (data: any) => {
            const store = getStore();
            if (store.has(id)) {
              const err: any = new Error("Document already exists");
              err.code = 6;
              throw err;
            }
            writeCount++;
            store.set(id, { ...data, id });
          },
        };
      },
      add: async (data: any) => {
        writeCount++;
        const id = `auto_${mockAuditLogs.length + 1}`;
        mockAuditLogs.push({ id, ...data });
        return { id };
      },
      get: async () => {
        docReadQueriesCount++;
        const store =
          colName === "promoLinks"
            ? mockPromoLinks
            : colName === "promoLinkNames"
              ? mockPromoLinkNames
              : colName === "consultationActivities"
                ? mockActivities
                : mockConsultations;
        let docs = Array.from(store.values());
        for (const f of filters) {
          if (f.op === "==") {
            if (f.field === "metadataJson.source.landingSlug") {
              docs = docs.filter(
                (d) =>
                  d?.metadataJson?.source &&
                  typeof d.metadataJson.source === "object" &&
                  d.metadataJson.source.landingSlug === f.value
              );
            } else {
              docs = docs.filter((d) => (d[f.field] === undefined ? null : d[f.field]) === f.value);
            }
          } else if (f.op === "in") {
            const arr = Array.isArray(f.value) ? f.value : [];
            docs = docs.filter((d) => arr.includes(d[f.field]));
          }
        }
        return {
          empty: docs.length === 0,
          size: docs.length,
          docs: docs.map((d) => ({
            id: d.id || d.slug,
            data: () => d,
          })),
        };
      },
    };

    return queryObj;
  };

  return {
    firestore: {
      collection: (col: string) => collectionHandler(col),
      runTransaction: async (cb: (tx: any) => Promise<any>) => {
        const stagedWrites: Array<() => void> = [];
        const tx = {
          get: async (ref: any) => ref.get(),
          create: (ref: any, data: any) => {
            stagedWrites.push(async () => {
              await ref.create(data);
            });
          },
        };
        const result = await cb(tx);
        for (const w of stagedWrites) {
          await w();
        }
        return result;
      },
    },
  };
});

vi.mock("./db/auditLogs.js", () => ({
  createAuditLog: vi.fn(async (log: any) => {
    writeCount++;
    mockAuditLogs.push(log);
  }),
}));

import { promoLinkRouter } from "./routers/promoLinkRouter.js";
import { clearPromoLinksCache } from "./db/promoLinks.js";
import { clearPromoLinkCountsCache } from "./db/promoLinkCounts.js";

describe("PL1: promoLinks router & database test", () => {
  beforeEach(async () => {
    const { defaultGrants } = await import("../shared/roleMenuPerms.js");
    h.grants = defaultGrants();
    mockPromoLinks.clear();
    mockPromoLinkNames.clear();
    mockConsultations.clear();
    mockActivities.clear();
    mockAuditLogs.length = 0;
    mockCapturedErrors.length = 0;
    writeCount = 0;
    countQueriesCount = 0;
    docReadQueriesCount = 0;
    clearPromoLinksCache();
    clearPromoLinkCountsCache();
  });

  const createCaller = (user: {
    role: string;
    openId?: string;
    id?: string;
    name?: string;
    email?: string;
    branchId?: string | null;
  }) => {
    return promoLinkRouter.createCaller({
      user,
      isGlobalAdmin: user.role === "president" || user.role === "super_admin",
      branchScope:
        user.role === "president" || user.role === "super_admin"
          ? { kind: "all" }
          : user.role === "branch_manager"
            ? { kind: "subset", ids: user.branchId ? [user.branchId, "sub_branch"] : [] }
            : { kind: "subset", ids: user.branchId ? [user.branchId] : [] },
      enforcedBranchId:
        user.role === "president" || user.role === "super_admin"
          ? null
          : (user.branchId ?? null),
    } as any);
  };

  it("1. 저장 후 목록에 이름·slug·utm·만든 사람이 올바르게 반환된다", async () => {
    const caller = createCaller({
      role: "manager",
      openId: "mgr-1",
      name: "김팀장",
      email: "mgr1@coway.kr",
      branchId: "branch-a",
    });

    const res = await caller.create({
      name: "봄맞이 광고",
      slug: "spring01",
      utmSource: "instagram",
      utmMedium: "cpc",
      utmCampaign: "spring2026",
    });
    expect(res.success).toBe(true);
    expect(res.slug).toBe("spring01");

    const list = await caller.list();
    expect(list.length).toBe(1);
    expect(list[0]).toMatchObject({
      name: "봄맞이 광고",
      slug: "spring01",
      utmSource: "instagram",
      utmMedium: "cpc",
      utmCampaign: "spring2026",
      createdByName: "김팀장",
      branchId: "branch-a",
    });

    const counts = await caller.counts({ slugs: ["spring01"] });
    expect(counts["spring01"]).toBe(0);
  });

  it("2. 같은 지점 안 '봄 광고'와 ' 봄  광고 '·'봄 광고'(대소문자)는 중복(CONFLICT) 거부, 다른 지점은 허용", async () => {
    const callerA = createCaller({
      role: "manager",
      openId: "mgr-a",
      name: "A팀장",
      branchId: "branch-a",
    });
    const callerB = createCaller({
      role: "manager",
      openId: "mgr-b",
      name: "B팀장",
      branchId: "branch-b",
    });

    await callerA.create({
      name: "봄 광고",
      slug: "springa1",
    });

    // Spacing variation in same branch -> CONFLICT
    await expect(
      callerA.create({
        name: "  봄   광고  ",
        slug: "springa2",
      })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: "같은 이름의 링크가 이미 있습니다",
    });

    // Case variation in same branch -> CONFLICT
    await callerA.create({
      name: "Summer Event",
      slug: "summera1",
    });
    await expect(
      callerA.create({
        name: "summer event",
        slug: "summera2",
      })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: "같은 이름의 링크가 이미 있습니다",
    });

    // Other branch allowed with same name
    await expect(
      callerB.create({
        name: "봄 광고",
        slug: "springb1",
      })
    ).resolves.toMatchObject({ success: true });
  });

  it("3. A지점 manager 목록에 B지점 링크 없음, 대표는 전부, branch_manager는 자기 범위, 지점 없는 manager 거부", async () => {
    const callerA = createCaller({ role: "manager", branchId: "branch-a" });
    const callerB = createCaller({ role: "manager", branchId: "branch-b" });
    const callerBM = createCaller({ role: "branch_manager", branchId: "branch-a" });
    const callerPresident = createCaller({ role: "president", branchId: null });
    const callerNoBranchMgr = createCaller({ role: "manager", branchId: null });

    await callerA.create({ name: "A링크", slug: "slugaaa1" });
    await callerB.create({ name: "B링크", slug: "slugbbb1" });

    // A manager sees only A
    const listA = await callerA.list();
    expect(listA.map((l) => l.slug)).toEqual(["slugaaa1"]);

    // B manager sees only B
    const listB = await callerB.list();
    expect(listB.map((l) => l.slug)).toEqual(["slugbbb1"]);

    // President sees all
    const listPres = await callerPresident.list();
    expect(listPres.map((l) => l.slug).sort()).toEqual(["slugaaa1", "slugbbb1"]);

    // Branch manager sees their scope
    const listBM = await callerBM.list();
    expect(listBM.map((l) => l.slug)).toContain("slugaaa1");
    expect(listBM.map((l) => l.slug)).not.toContain("slugbbb1");

    // Manager with no branch is rejected
    await expect(callerNoBranchMgr.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      callerNoBranchMgr.create({ name: "무지점", slug: "slugxxx1" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("4. 재신청도 집계: 새 신청 2(created) + 재신청 1(reapplied) + 다른 슬러그 1 -> 3, 단일 count 쿼리", async () => {
    const caller = createCaller({ role: "president", branchId: null });
    await caller.create({ name: "링크A", slug: "slugaaa1" });
    await caller.create({ name: "링크B", slug: "slugbbb1" });
    await caller.create({ name: "링크C", slug: "slugccc1" });

    // 새 신청 2 (created, slugaaa1)
    mockActivities.set("act1", {
      id: "act1",
      type: "created",
      metadataJson: { source: { channel: "promo", landingSlug: "slugaaa1" } },
    });
    mockActivities.set("act2", {
      id: "act2",
      type: "created",
      metadataJson: { source: { channel: "promo", landingSlug: "slugaaa1" } },
    });
    // 재신청 1 (reapplied, slugaaa1)
    mockActivities.set("act3", {
      id: "act3",
      type: "reapplied",
      metadataJson: { source: { channel: "promo", landingSlug: "slugaaa1" } },
    });
    // 다른 슬러그 1 (created, slugother)
    mockActivities.set("act4", {
      id: "act4",
      type: "created",
      metadataJson: { source: { channel: "promo", landingSlug: "slugother" } },
    });
    // 링크B 신청 1 (created, slugbbb1)
    mockActivities.set("act5", {
      id: "act5",
      type: "created",
      metadataJson: { source: { channel: "promo", landingSlug: "slugbbb1" } },
    });
    // source가 문자열이거나 landingSlug가 없는 활동 (크래시 방지)
    mockActivities.set("act6", {
      id: "act6",
      type: "call_log",
      metadataJson: { source: "home_tour" },
    });

    clearPromoLinkCountsCache();
    const counts = await caller.counts({ slugs: ["slugaaa1", "slugbbb1", "slugccc1"] });

    // slugaaa1: 새 신청 2 + 재신청 1 = 3
    expect(counts["slugaaa1"]).toBe(3);
    // slugbbb1: 1
    expect(counts["slugbbb1"]).toBe(1);
    // slugccc1: 0
    expect(counts["slugccc1"]).toBe(0);
  });

  it("5. 조회 비용 상한: 링크 150개여도 목록은 최대 100개, count 쿼리 수 <= 20 (링크당 1회 x 20)", async () => {
    const caller = createCaller({ role: "president", branchId: null });

    // Prepopulate 150 links directly into store
    for (let i = 1; i <= 150; i++) {
      const slug = `slug${String(i).padStart(4, "0")}`;
      mockPromoLinks.set(slug, {
        slug,
        name: `프로모션 ${i}`,
        nameKey: `프로모션 ${i}`,
        branchId: null,
        createdById: "admin",
        createdByName: "관리자",
        createdAt: new Date(Date.now() - i * 1000),
      });
    }

    clearPromoLinksCache();
    clearPromoLinkCountsCache();

    // 1. List query returns at most 100 items
    const list = await caller.list();
    expect(list.length).toBe(100);

    // 2. Count query for first visible page (20 items)
    countQueriesCount = 0;
    const page1Slugs = list.slice(0, 20).map((l) => l.slug);
    const counts = await caller.counts({ slugs: page1Slugs });

    expect(Object.keys(counts).length).toBe(20);
    // Maximum 20 queries (1 query per slug * 20 slugs)
    expect(countQueriesCount).toBeLessThanOrEqual(20);
  });

  it("6. slug 충돌 CONFLICT, SLUG_RE 위반 거부", async () => {
    const caller = createCaller({ role: "manager", branchId: "b-1" });
    await caller.create({ name: "정상1", slug: "valid001" });

    // Slug conflict
    await expect(
      caller.create({ name: "정상2", slug: "valid001" })
    ).rejects.toMatchObject({ code: "CONFLICT" });

    // SLUG_RE violation (too short, uppercase, special chars)
    await expect(caller.create({ name: "짧음", slug: "abc" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller.create({ name: "대문자", slug: "UPPERCASE1" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller.create({ name: "특수문자", slug: "slug-hyphen" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("7. 이름 빈 값·공백만·41자 거부, <>&'\"·이모지 저장 허용", async () => {
    const caller = createCaller({ role: "manager", branchId: "b-1" });

    // Empty or spaces only
    await expect(caller.create({ name: "", slug: "slug0001" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller.create({ name: "   ", slug: "slug0002" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller.create({ name: "\t\r\n", slug: "slug0003" })).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // 41 chars rejected
    const name41 = "가".repeat(41);
    await expect(caller.create({ name: name41, slug: "slug0004" })).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // Special characters & emoji allowed (1~40 chars)
    const specialName = "<테스트 & '봄' \"이벤트\"> 🌸🎉";
    await expect(caller.create({ name: specialName, slug: "slug0005" })).resolves.toMatchObject({ success: true });

    const list = await caller.list();
    const found = list.find((l) => l.slug === "slug0005");
    expect(found?.name).toBe(specialName);
  });

  it("8. utm 한글·공백·& 거부, 대문자는 소문자로 저장, utm 빈 값 허용", async () => {
    const caller = createCaller({ role: "manager", branchId: "b-1" });

    // Korean in utm rejected
    await expect(
      caller.create({ name: "UTM한글", slug: "slug0011", utmSource: "인스타" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // Space in utm rejected
    await expect(
      caller.create({ name: "UTM공백", slug: "slug0012", utmSource: "insta gram" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // & in utm rejected
    await expect(
      caller.create({ name: "UTM특수", slug: "slug0013", utmSource: "a&b" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // Uppercase stored as lowercase
    await caller.create({
      name: "대문자UTM",
      slug: "slug0014",
      utmSource: "INSTAGRAM",
      utmMedium: "CPC",
      utmCampaign: "SUMMER-2026",
    });

    const list = await caller.list();
    const found = list.find((l) => l.slug === "slug0014");
    expect(found?.utmSource).toBe("instagram");
    expect(found?.utmMedium).toBe("cpc");
    expect(found?.utmCampaign).toBe("summer-2026");

    // Empty utm allowed
    await expect(
      caller.create({ name: "빈UTM", slug: "slug0015", utmSource: "", utmMedium: "  " })
    ).resolves.toMatchObject({ success: true });
  });

  it("9. utm 개인정보: 숫자·하이픈만으로 9자 이상(전화번호 꼴)이면 거부", async () => {
    const caller = createCaller({ role: "manager", branchId: "b-1" });

    // 010-1234-5678 rejected
    await expect(
      caller.create({ name: "전화번호1", slug: "phone0001", utmSource: "010-1234-5678" })
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });

    // 01012345678 rejected
    await expect(
      caller.create({ name: "전화번호2", slug: "phone0002", utmMedium: "01012345678" })
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });

    // Valid non-phone format allowed
    await expect(
      caller.create({ name: "정상UTM", slug: "phone0003", utmSource: "spring-2026" })
    ).resolves.toMatchObject({ success: true });
  });

  it("10. createdById·createdByName은 서버 ctx에서만 취득 (입력 위조 불가)", async () => {
    const caller = createCaller({
      role: "manager",
      openId: "real-mgr-id",
      name: "진짜매니저",
      branchId: "b-1",
    });

    await caller.create({
      name: "작성자테스트",
      slug: "creator01",
      ...({ createdById: "fake-id", createdByName: "가짜작성자" } as any),
    });

    const list = await caller.list();
    const found = list.find((l) => l.slug === "creator01");
    expect(found?.createdById).toBe("real-mgr-id");
    expect(found?.createdByName).toBe("진짜매니저");
  });

  it("11. 역할: agent가 create·list 직접 호출 -> FORBIDDEN, 쓰기 0회", async () => {
    const agentCaller = appRouter.createCaller({
      user: {
        role: "agent",
        openId: "agent-1",
        id: "agent-1",
        name: "상담원",
        branchId: "b-1",
      },
      req: { headers: {} },
      res: {},
    } as any).promoLink;

    writeCount = 0;

    // Direct call create -> FORBIDDEN
    await expect(
      agentCaller.create({ name: "상담원링크", slug: "agent0001" })
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(writeCount).toBe(0);

    // Direct call list -> FORBIDDEN
    await expect(agentCaller.list()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(writeCount).toBe(0);

    // Direct call counts -> FORBIDDEN
    await expect(agentCaller.counts({ slugs: ["some-slug"] })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(writeCount).toBe(0);
  });

  it("12. 거부 경우마다 Firestore 쓰기 0회", async () => {
    const caller = createCaller({ role: "manager", branchId: "b-1" });
    const callerNoBranch = createCaller({ role: "manager", branchId: null });

    writeCount = 0;

    // Reject: missing branch
    await expect(callerNoBranch.create({ name: "이름", slug: "slug0021" })).rejects.toThrow();
    expect(writeCount).toBe(0);

    // Reject: empty name
    await expect(caller.create({ name: "", slug: "slug0022" })).rejects.toThrow();
    expect(writeCount).toBe(0);

    // Reject: 41 chars name
    await expect(caller.create({ name: "a".repeat(41), slug: "slug0023" })).rejects.toThrow();
    expect(writeCount).toBe(0);

    // Reject: invalid slug
    await expect(caller.create({ name: "정상", slug: "bad!" })).rejects.toThrow();
    expect(writeCount).toBe(0);

    // Reject: invalid utm
    await expect(caller.create({ name: "정상", slug: "slug0024", utmSource: "한글" })).rejects.toThrow();
    expect(writeCount).toBe(0);

    // Reject: phone number utm
    await expect(caller.create({ name: "정상", slug: "slug0025", utmSource: "010-9999-8888" })).rejects.toThrow();
    expect(writeCount).toBe(0);

    // Create 1 valid link -> writeCount > 0
    await caller.create({ name: "정상링크", slug: "slug0026" });
    const countAfterValid = writeCount;
    expect(countAfterValid).toBeGreaterThan(0);

    // Reject: duplicate name in same branch
    await expect(caller.create({ name: "정상링크", slug: "slug0027" })).rejects.toThrow();
    expect(writeCount).toBe(countAfterValid);

    // Reject: duplicate slug
    await expect(caller.create({ name: "다른링크", slug: "slug0026" })).rejects.toThrow();
    expect(writeCount).toBe(countAfterValid);
  });

  it("13. 4차 집계: count 쿼리 수 = 링크당 1회, 문서 읽기 0 / 새 신청 2 + 재신청 1 + 다른 슬러그 1 -> 3 / 집계 오류 시 null·captureServerError 1회", async () => {
    const caller = createCaller({ role: "manager", branchId: "b-1" });
    await caller.create({ name: "단일집계테스트", slug: "counts001" });

    // 새 신청 2 (created) + 재신청 1 (reapplied) + 다른 슬러그 1 (created)
    mockActivities.set("act_c1", {
      id: "act_c1",
      type: "created",
      metadataJson: { source: { channel: "promo", landingSlug: "counts001" } },
    });
    mockActivities.set("act_c2", {
      id: "act_c2",
      type: "created",
      metadataJson: { source: { channel: "promo", landingSlug: "counts001" } },
    });
    mockActivities.set("act_r1", {
      id: "act_r1",
      type: "reapplied",
      metadataJson: { source: { channel: "promo", landingSlug: "counts001" } },
    });
    mockActivities.set("act_other", {
      id: "act_other",
      type: "created",
      metadataJson: { source: { channel: "promo", landingSlug: "other001" } },
    });

    // 정상 집계: counts 호출
    countQueriesCount = 0;
    docReadQueriesCount = 0;
    clearPromoLinkCountsCache();

    const counts = await caller.counts({ slugs: ["counts001"] });
    expect(counts["counts001"]).toBe(3);
    // count 쿼리 수는 링크당 1회
    expect(countQueriesCount).toBe(1);
    // 문서 읽기(.get() 조회)는 0회
    expect(docReadQueriesCount).toBe(0);

    // 집계 오류 시뮬레이션
    mockCapturedErrors.length = 0;
    clearPromoLinkCountsCache();

    const errCounts = await caller.counts({ slugs: ["error-slug"] });
    // 오류 시 null 반환
    expect(errCounts["error-slug"]).toBeNull();
    // captureServerError 1회 호출
    expect(mockCapturedErrors.length).toBe(1);
    expect(mockCapturedErrors[0].context).toEqual({
      stage: "promoLinkCounts",
      slug: "error-slug",
    });
  });
});
