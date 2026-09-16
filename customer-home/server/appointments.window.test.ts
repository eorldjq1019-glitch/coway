import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";

const docs = new Map<string, any>();
const seedAppointments: any[] = [];
const created: any[] = [];
const recordedWheres: Array<[string, string, any]> = [];
const mockUsers: Record<string, any> = {};

function createQuery(items: any[]) {
  return {
    where: (field: string, op: string, val: any) => {
      recordedWheres.push([field, op, val]);
      const next = items.filter((it) => {
        if (field === "agentId" && op === "==") return it.agentId === val;
        if (field === "status" && op === "==") return it.status === val;
        const toMs = (v: any) => (v?.toDate ? v.toDate() : new Date(v)).getTime();
        if (field === "endAt" && op === ">") return toMs(it.endAt) > toMs(val);
        if (field === "startAt" && op === ">=") return toMs(it.startAt) >= toMs(val);
        if (field === "startAt" && op === "<") return toMs(it.startAt) < toMs(val);
        return true;
      });
      return createQuery(next);
    },
    limit: (n: number) => createQuery(items.slice(0, n)),
    get: async () => ({ size: items.length, docs: items.map((d, i) => ({ id: d.id || `doc-${i}`, data: () => d })) }),
  };
}

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => ({
      doc: (id?: string) => {
        const docId = id || `auto-${Date.now()}`;
        return { id: docId, get: async () => ({ exists: docs.has(docId), data: () => docs.get(docId) }) };
      },
      ...createQuery(name === "appointments" ? seedAppointments : []),
    }),
    runTransaction: async (cb: any) => cb({
      get: async (x: any) => x.get(),
      create: (ref: any, d: any) => created.push({ id: ref.id, ...d }),
    }),
  },
}));

vi.mock("./db/admin.users.js", () => ({
  getUserByOpenId: vi.fn(async (openId: string) => mockUsers[openId] || null),
  listUsers: vi.fn(async () => Object.values(mockUsers)),
}));

vi.mock("./leadAccessHelpers.js", () => ({
  assertLeadAccessById: vi.fn(async (id: string, user: any) => ({ id, branchId: user?.branchId || "br-1" })),
  resolveBranchScope: vi.fn(() => ({ kind: "all" })),
}));

import { createAppointment, checkAppointmentOverlap } from "./db/appointments.js";
import { appointmentsRouter } from "./routers/appointments.js";

function callerFor(user: any) {
  return appointmentsRouter.createCaller({ user, req: { headers: {}, ip: "127.0.0.1" } as any, res: {} as any } as any);
}

describe("appointments.window.test.ts (COWAY-FIX-A2-9)", () => {
  const now = new Date();
  const baseReq = { consultationId: "lead-1", customerName: "홍길동", phone: "010-1234-5678", type: "installation" as const, agentId: "A", branchId: "br-1" };

  beforeEach(() => {
    docs.clear();
    seedAppointments.length = 0;
    created.length = 0;
    recordedWheres.length = 0;
    Object.keys(mockUsers).forEach((k) => delete mockUsers[k]);
  });

  it("(a) 레거시 32시간 예약과 겹치는 슬롯은 CONFLICT, created 0", async () => {
    seedAppointments.push({ agentId: "A", status: "scheduled", startAt: new Date(now.getTime() - 30 * 3600_000), endAt: new Date(now.getTime() + 2 * 3600_000) });
    const p = { ...baseReq, startAt: new Date(now.getTime() + 1 * 3600_000), endAt: new Date(now.getTime() + 2 * 3600_000) };
    await expect(createAppointment(p)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(created).toHaveLength(0);
  });

  it("(b) 겹치지 않는 슬롯은 생성 성공, 64자 hex bodyHash", async () => {
    seedAppointments.push({ agentId: "A", status: "scheduled", startAt: new Date(now.getTime() - 30 * 3600_000), endAt: new Date(now.getTime() + 2 * 3600_000) });
    const p = { ...baseReq, startAt: new Date(now.getTime() + 3 * 3600_000), endAt: new Date(now.getTime() + 4 * 3600_000) };
    const id = await createAppointment(p);
    expect(id).toBeDefined();
    expect(created[0].agentId).toBe("A");
    expect(created[0].bodyHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("(c) 24시간 1분 초과 span -> BAD_REQUEST, (d) endAt <= startAt -> BAD_REQUEST", async () => {
    const s = new Date();
    await expect(createAppointment({ ...baseReq, startAt: s, endAt: new Date(s.getTime() + 24 * 3600_000 + 60_000) })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(createAppointment({ ...baseReq, startAt: s, endAt: s })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(createAppointment({ ...baseReq, startAt: s, endAt: new Date(s.getTime() - 1000) })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("(e) 라우터 zod refine에서 24시간 초과 시 400 거부", async () => {
    mockUsers["ag-1"] = { id: "u-1", openId: "ag-1", role: "agent", status: "active", branchId: "br-1" };
    const caller = callerFor({ id: "u-1", openId: "ag-1", role: "agent", branchId: "br-1" });
    const s = new Date();
    const e = new Date(s.getTime() + 25 * 3600_000);
    await expect(caller.create({ consultationId: "c-1", customerName: "고객", phone: "01012345678", type: "installation", startAt: s.toISOString(), endAt: e.toISOString(), agentId: "ag-1" })).rejects.toThrow();
  });

  it("(f) bodyHash 없는 기존 예약 재시도(동일 본문) -> ID 반환, created 0", async () => {
    const s = new Date(now.getTime() + 10_000), e = new Date(now.getTime() + 3600_000);
    docs.set("req-1", { agentId: "A", startAt: s, endAt: e, phone: "010-1234-5678" });
    const res = await createAppointment({ ...baseReq, requestId: "req-1", agentId: "A", startAt: s, endAt: e, phone: "01012345678" });
    expect(res).toBe("req-1");
    expect(created).toHaveLength(0);
  });

  it("(g) 같은 requestId agentId 다름 -> CONFLICT, (h) agentId 없음 -> CONFLICT", async () => {
    const s = new Date(now.getTime() + 10_000), e = new Date(now.getTime() + 3600_000);
    docs.set("req-2", { agentId: "A", startAt: s, endAt: e, phone: "010-1234-5678" });
    await expect(createAppointment({ ...baseReq, requestId: "req-2", agentId: "B", startAt: s, endAt: e })).rejects.toMatchObject({ code: "CONFLICT" });
    docs.set("req-3", { startAt: s, endAt: e, phone: "010-1234-5678" });
    await expect(createAppointment({ ...baseReq, requestId: "req-3", agentId: "A", startAt: s, endAt: e })).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("(i) checkAppointmentOverlap과 createAppointment 모두 where에 endAt > 있고 startAt 없음", async () => {
    const s = new Date(now.getTime() + 10_000), e = new Date(now.getTime() + 3600_000);
    recordedWheres.length = 0;
    await checkAppointmentOverlap("A", s, e);
    const overlapEndAt = recordedWheres.find(([f, op]) => f === "endAt" && op === ">");
    const overlapStartAt = recordedWheres.find(([f]) => f === "startAt");
    expect(overlapEndAt).toBeDefined();
    expect(overlapStartAt).toBeUndefined();

    recordedWheres.length = 0;
    await createAppointment({ ...baseReq, startAt: s, endAt: e });
    const createEndAt = recordedWheres.find(([f, op]) => f === "endAt" && op === ">");
    const createStartAt = recordedWheres.find(([f]) => f === "startAt");
    expect(createEndAt).toBeDefined();
    expect(createStartAt).toBeUndefined();
  });

  it("(j) 담당자 status가 revoked, resigned, inactive 3변형 -> FORBIDDEN, created 0", async () => {
    const caller = callerFor({ id: "mgr-1", openId: "mgr-1", role: "manager", branchId: "br-1" });
    const s = new Date(now.getTime() + 10_000).toISOString(), e = new Date(now.getTime() + 3600_000).toISOString();
    for (const st of ["revoked", "resigned", "inactive"]) {
      mockUsers[`ag-${st}`] = { id: `u-${st}`, openId: `ag-${st}`, role: "agent", status: st, branchId: "br-1" };
      await expect(caller.create({ consultationId: "c-1", customerName: "고객", phone: "01012345678", type: "installation", startAt: s, endAt: e, agentId: `ag-${st}` })).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
    expect(created).toHaveLength(0);
  });

  it("(k) 시드 500건(전부 비겹침, endAt > slotStart) -> createAppointment 가 INTERNAL_SERVER_ERROR, created.length === 0", async () => {
    const s = new Date(now.getTime() + 10_000), e = new Date(now.getTime() + 3600_000);
    for (let i = 0; i < 500; i++) {
      seedAppointments.push({
        agentId: "A",
        status: "scheduled",
        startAt: new Date(e.getTime() + (i + 1) * 3600_000),
        endAt: new Date(e.getTime() + (i + 2) * 3600_000),
      });
    }
    await expect(createAppointment({ ...baseReq, agentId: "A", startAt: s, endAt: e })).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
      message: "예약 겹침 검사 상한(500)에 도달했습니다. 관리자에게 문의해 주세요.",
    });
    expect(created).toHaveLength(0);
  });

  it("(l) 같은 시드 500건으로 checkAppointmentOverlap 도 throw", async () => {
    const s = new Date(now.getTime() + 10_000), e = new Date(now.getTime() + 3600_000);
    for (let i = 0; i < 500; i++) {
      seedAppointments.push({
        agentId: "A",
        status: "scheduled",
        startAt: new Date(e.getTime() + (i + 1) * 3600_000),
        endAt: new Date(e.getTime() + (i + 2) * 3600_000),
      });
    }
    await expect(checkAppointmentOverlap("A", s, e)).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
      message: "예약 겹침 검사 상한(500)에 도달했습니다. 관리자에게 문의해 주세요.",
    });
  });

  it("(m) 시드 499건 비겹침 -> createAppointment 정상 생성(created.length === 1) 그리고 checkAppointmentOverlap 이 false", async () => {
    const s = new Date(now.getTime() + 10_000), e = new Date(now.getTime() + 3600_000);
    for (let i = 0; i < 499; i++) {
      seedAppointments.push({
        agentId: "A",
        status: "scheduled",
        startAt: new Date(e.getTime() + (i + 1) * 3600_000),
        endAt: new Date(e.getTime() + (i + 2) * 3600_000),
      });
    }
    const id = await createAppointment({ ...baseReq, agentId: "A", startAt: s, endAt: e });
    expect(id).toBeDefined();
    expect(created).toHaveLength(1);
    const hasOverlap = await checkAppointmentOverlap("A", s, e);
    expect(hasOverlap).toBe(false);
  });

  it("(m2) 시드 499건 중 1건 겹침 -> checkAppointmentOverlap 이 true (무조건 throw 스텁 차단)", async () => {
    const s = new Date(now.getTime() + 10_000), e = new Date(now.getTime() + 3600_000);
    seedAppointments.push({
      agentId: "A",
      status: "scheduled",
      startAt: new Date(s.getTime() + 1000),
      endAt: new Date(e.getTime() - 1000),
    });
    for (let i = 0; i < 498; i++) {
      seedAppointments.push({
        agentId: "A",
        status: "scheduled",
        startAt: new Date(e.getTime() + (i + 1) * 3600_000),
        endAt: new Date(e.getTime() + (i + 2) * 3600_000),
      });
    }
    const hasOverlap = await checkAppointmentOverlap("A", s, e);
    expect(hasOverlap).toBe(true);
  });

  it("(n) 강남 manager 가 분당 소속 status:revoked 상담원에게 생성 -> FORBIDDEN 소속 지점 메시지 (status/role 메시지 아님)", async () => {
    const gnCaller = callerFor({ id: "gn-mgr", openId: "gn-mgr", role: "manager", branchId: "gangnam" });
    const s = new Date(now.getTime() + 10_000).toISOString(), e = new Date(now.getTime() + 3600_000).toISOString();
    mockUsers["bd-revoked"] = { id: "u-bd", openId: "bd-revoked", role: "agent", status: "revoked", branchId: "bundang" };
    await expect(gnCaller.create({
      consultationId: "c-1", customerName: "고객", phone: "01012345678", type: "installation", startAt: s, endAt: e, agentId: "bd-revoked"
    })).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "소속 지점의 사용자에게만 일정을 배정할 수 있습니다.",
    });
  });

  it("(n2) 강남 manager 가 분당 소속 role:customer 에게 생성 -> FORBIDDEN 같은 소속 지점 메시지", async () => {
    const gnCaller = callerFor({ id: "gn-mgr", openId: "gn-mgr", role: "manager", branchId: "gangnam" });
    const s = new Date(now.getTime() + 10_000).toISOString(), e = new Date(now.getTime() + 3600_000).toISOString();
    mockUsers["bd-customer"] = { id: "u-bd2", openId: "bd-customer", role: "customer", status: "active", branchId: "bundang" };
    await expect(gnCaller.create({
      consultationId: "c-1", customerName: "고객", phone: "01012345678", type: "installation", startAt: s, endAt: e, agentId: "bd-customer"
    })).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "소속 지점의 사용자에게만 일정을 배정할 수 있습니다.",
    });
  });

  it("(o) 같은 지점 revoked -> 활성 상태의 담당자만 ... (기존 j 유지 확인)", async () => {
    const gnCaller = callerFor({ id: "gn-mgr", openId: "gn-mgr", role: "manager", branchId: "gangnam" });
    const s = new Date(now.getTime() + 10_000).toISOString(), e = new Date(now.getTime() + 3600_000).toISOString();
    mockUsers["gn-revoked"] = { id: "u-gn", openId: "gn-revoked", role: "agent", status: "revoked", branchId: "gangnam" };
    await expect(gnCaller.create({
      consultationId: "c-1", customerName: "고객", phone: "01012345678", type: "installation", startAt: s, endAt: e, agentId: "gn-revoked"
    })).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "활성 상태의 담당자만 일정을 배정할 수 있습니다.",
    });
  });
});
