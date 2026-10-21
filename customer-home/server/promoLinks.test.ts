import { describe, it, expect, vi, beforeEach } from "vitest";

// In-memory mock store
const mockPromoLinks = new Map<string, any>();
const mockConsultations = new Map<string, any>();
const mockAuditLogs: any[] = [];
let writeCount = 0;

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
          let docs = Array.from(mockConsultations.values());
          for (const f of filters) {
            if (f.field === "source.landingSlug" && f.op === "==") {
              docs = docs.filter((d) => d?.source && typeof d.source === "object" && d.source.landingSlug === f.value);
            }
          }
          return { data: () => ({ count: docs.length }) };
        },
      }),
      doc: (id: string) => ({
        id,
        create: async (data: any) => {
          if (mockPromoLinks.has(id)) {
            const err: any = new Error("Document already exists");
            err.code = 6;
            throw err;
          }
          writeCount++;
          mockPromoLinks.set(id, { ...data, id });
        },
        get: async () => ({
          exists: mockPromoLinks.has(id),
          id,
          data: () => mockPromoLinks.get(id),
        }),
      }),
      add: async (data: any) => {
        writeCount++;
        const id = `auto_${mockAuditLogs.length + 1}`;
        mockAuditLogs.push({ id, ...data });
        return { id };
      },
      get: async () => {
        const store = colName === "promoLinks" ? mockPromoLinks : mockConsultations;
        let docs = Array.from(store.values());
        for (const f of filters) {
          if (f.op === "==") {
            docs = docs.filter((d) => (d[f.field] === undefined ? null : d[f.field]) === f.value);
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

describe("PL1: promoLinks router & database test", () => {
  beforeEach(() => {
    mockPromoLinks.clear();
    mockConsultations.clear();
    mockAuditLogs.length = 0;
    writeCount = 0;
    clearPromoLinksCache();
  });

  const createCaller = (user: { role: string; openId?: string; id?: string; name?: string; email?: string; branchId?: string | null }) => {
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
      consultationCount: 0,
    });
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

  it("4. 집계: slug A 상담 3건, B 1건, source가 문자열 'home_tour'인 문서 섞여도 A=3, B=1, 없는 링크 0", async () => {
    const caller = createCaller({ role: "president", branchId: null });
    await caller.create({ name: "링크A", slug: "slugaaa1" });
    await caller.create({ name: "링크B", slug: "slugbbb1" });
    await caller.create({ name: "링크C", slug: "slugccc1" });

    // Populate mock consultations
    mockConsultations.set("c1", { id: "c1", source: { channel: "promo", landingSlug: "slugaaa1" } });
    mockConsultations.set("c2", { id: "c2", source: { channel: "promo", landingSlug: "slugaaa1" } });
    mockConsultations.set("c3", { id: "c3", source: { channel: "promo", landingSlug: "slugaaa1" } });
    mockConsultations.set("c4", { id: "c4", source: { channel: "promo", landingSlug: "slugbbb1" } });
    mockConsultations.set("c5", { id: "c5", source: "home_tour" }); // string source, must not crash or match
    mockConsultations.set("c6", { id: "c6", source: null });

    clearPromoLinksCache();
    const list = await caller.list();
    const map = new Map(list.map((l) => [l.slug, l.consultationCount]));
    expect(map.get("slugaaa1")).toBe(3);
    expect(map.get("slugbbb1")).toBe(1);
    expect(map.get("slugccc1")).toBe(0);
  });

  it("5. slug 충돌 CONFLICT, SLUG_RE 위반 거부", async () => {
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

  it("6. 이름 빈 값·공백만·41자 거부, <>&'\"·이모지 저장 허용", async () => {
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

  it("7. utm 한글·공백·& 거부, 대문자는 소문자로 저장, utm 빈 값 허용", async () => {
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

  it("8. 거부 경우마다 Firestore 쓰기 0회", async () => {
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

    // Create 1 valid link -> writeCount > 0
    await caller.create({ name: "정상링크", slug: "slug0025" });
    const countAfterValid = writeCount;
    expect(countAfterValid).toBeGreaterThan(0);

    // Reject: duplicate name in same branch
    await expect(caller.create({ name: "정상링크", slug: "slug0026" })).rejects.toThrow();
    expect(writeCount).toBe(countAfterValid);

    // Reject: duplicate slug
    await expect(caller.create({ name: "다른링크", slug: "slug0025" })).rejects.toThrow();
    expect(writeCount).toBe(countAfterValid);
  });
});
