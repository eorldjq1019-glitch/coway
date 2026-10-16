import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const store = new Map<string, any>();
let activeTxLog: { type: string; path: string; data?: any }[] = [];
let txInstances: any[] = [];
let txFailNext = false;

function makeDocRef(path: string): any {
  const parts = path.split("/");
  const id = parts[parts.length - 1];
  return {
    id,
    path,
    collection: (sub: string) => makeColRef(`${path}/${sub}`),
    get: vi.fn(async () => ({
      exists: store.has(path),
      id,
      data: () => store.get(path),
    })),
    set: vi.fn(async (data: any, opts?: any) => {
      const existing = opts?.merge ? store.get(path) || {} : {};
      store.set(path, { ...existing, ...data });
    }),
    update: vi.fn(async (data: any) => {
      const existing = store.get(path) || {};
      store.set(path, { ...existing, ...data });
    }),
  };
}

function makeColRef(path: string): any {
  return {
    path,
    doc: (id?: string) => makeDocRef(id ? `${path}/${id}` : `${path}/gen-${crypto.randomUUID()}`),
    add: vi.fn(async (data: any) => {
      const id = crypto.randomUUID();
      const docPath = `${path}/${id}`;
      store.set(docPath, data);
      return makeDocRef(docPath);
    }),
  };
}

class MockTx {
  writes: { op: string; path: string; data?: any }[] = [];
  async get(ref: any) {
    activeTxLog.push({ type: "get", path: ref.path });
    const exists = store.has(ref.path);
    return {
      exists,
      id: ref.id,
      data: () => store.get(ref.path),
    };
  }
  create(ref: any, data: any) {
    activeTxLog.push({ type: "create", path: ref.path, data });
    this.writes.push({ op: "create", path: ref.path, data });
  }
  set(ref: any, data: any, opts?: any) {
    activeTxLog.push({ type: "set", path: ref.path, data });
    this.writes.push({ op: "set", path: ref.path, data, opts });
  }
  update(ref: any, data: any) {
    activeTxLog.push({ type: "update", path: ref.path, data });
    this.writes.push({ op: "update", path: ref.path, data });
  }
}

const mockCreateAuditLog = vi.fn().mockResolvedValue(undefined);
const mockIncrementTodayCalls = vi.fn().mockResolvedValue(undefined);
const mockCreateAppointment = vi.fn().mockResolvedValue("appt-123");

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => makeColRef(name),
    runTransaction: async (cb: (tx: any) => Promise<any>) => {
      const tx = new MockTx();
      txInstances.push(tx);
      const res = await cb(tx);
      if (txFailNext) {
        txFailNext = false;
        throw new Error("Simulated transaction commit failure");
      }
      for (const w of tx.writes) {
        const existing = store.get(w.path) || {};
        store.set(w.path, { ...existing, ...w.data });
      }
      return res;
    },
  },
}));

vi.mock("./leadAccessHelpers.js", () => ({
  assertLeadAccessById: vi.fn().mockResolvedValue({
    id: "c-1",
    branchId: "branch-a",
    lockedBy: { openId: "agent-1" },
  }),
}));

vi.mock("./db/appointments.js", () => ({
  createAppointment: (...args: any[]) => mockCreateAppointment(...args),
}));

vi.mock("./db/appointmentContact.js", () => ({
  resolveAppointmentContact: vi.fn().mockImplementation((input) => Promise.resolve(input)),
}));

vi.mock("./db/admin.users.js", () => ({
  getUserByOpenId: vi.fn().mockResolvedValue({
    openId: "agent-1",
    role: "agent",
    branchId: "branch-a",
    status: "active",
  }),
}));

vi.mock("./db.js", () => ({
  validateReferralCode: vi.fn().mockResolvedValue({ valid: true }),
  createAuditLog: (...args: any[]) => mockCreateAuditLog(...args),
}));

vi.mock("./db/business.org.js", () => ({
  listOrganizationUnits: vi.fn().mockResolvedValue([
    { id: "branch-a", active: 1, unitType: "branch" },
  ]),
}));

vi.mock("./db/slaConfig.js", () => ({
  getSlaMinutes: vi.fn().mockResolvedValue(60),
}));

vi.mock("./db/agentDailyStats.js", () => ({
  incrementTodayCalls: (...args: any[]) => mockIncrementTodayCalls(...args),
}));

vi.mock("./db/firstContact.js", () => ({
  markFirstContact: vi.fn().mockResolvedValue(undefined),
}));

import { router } from "./_core/trpc.js";
import { createManualConsultation } from "./procedures/manualConsultation.js";
import { appointmentsRouter } from "./routers/appointments.js";
import { crmActivitiesRouter } from "./routers/crmActivitiesRouter.js";
import { saveEstimate } from "./db/estimates.js";

const testAppRouter = router({
  createManualConsultation,
  appointments: appointmentsRouter,
  crmActivities: crmActivitiesRouter,
});

describe("IDM2A Idempotency Suite", () => {
  const ctx = {
    user: {
      openId: "agent-1",
      name: "김상담",
      email: "agent1@coway.test",
      role: "agent",
      branchId: "branch-a",
    },
    req: { headers: {}, ip: "127.0.0.1" },
  } as any;

  const caller = testAppRouter.createCaller(ctx);

  beforeEach(() => {
    store.clear();
    activeTxLog = [];
    txInstances = [];
    txFailNext = false;
    vi.clearAllMocks();
  });

  describe("수기 접수 (Manual Consultation)", () => {
    it("같은 requestId·같은 입력 두 번 → 두 번째 tx 쓰기 0·duplicate", async () => {
      const requestId = crypto.randomUUID();
      const input = {
        name: "홍길동",
        phone: "010-1234-5678",
        inboundChannel: "phone_inbound" as const,
        initialNote: "신규 접수",
        requestId,
      };

      const res1 = await caller.createManualConsultation(input);
      expect(res1.success).toBe(true);
      expect(res1.id).toBe(`manual-${requestId}`);
      expect((res1 as any).duplicate).toBeUndefined();

      activeTxLog = [];
      const res2 = await caller.createManualConsultation(input);
      expect(res2.success).toBe(true);
      expect(res2.id).toBe(`manual-${requestId}`);
      expect((res2 as any).duplicate).toBe(true);

      const writesInTx2 = activeTxLog.filter((x) => x.type !== "get");
      expect(writesInTx2.length).toBe(0);
    });

    it("같은 requestId·다른 이름 → CONFLICT", async () => {
      const requestId = crypto.randomUUID();
      const input = {
        name: "홍길동",
        phone: "010-1234-5678",
        inboundChannel: "phone_inbound" as const,
        requestId,
      };
      await caller.createManualConsultation(input);
      await expect(
        caller.createManualConsultation({ ...input, name: "이순신" })
      ).rejects.toThrowError(/CONFLICT/);
    });

    it("트랜잭션이 커밋 전에 실패하면 상담·활동·감사 셋 다 없음 (한 트랜잭션 증명)", async () => {
      const requestId = crypto.randomUUID();
      txFailNext = true;
      await expect(
        caller.createManualConsultation({
          name: "실패고객",
          phone: "010-1111-2222",
          inboundChannel: "phone_inbound",
          requestId,
        })
      ).rejects.toThrow("Simulated transaction commit failure");

      const lastTx = txInstances[txInstances.length - 1];
      expect(lastTx.writes.length).toBe(3);
      expect(lastTx.writes.map((w: any) => w.op)).toEqual(["create", "create", "create"]);

      expect(store.has(`consultationRequests/manual-${requestId}`)).toBe(false);
      expect(store.has(`consultationRequests/manual-${requestId}/activities/created`)).toBe(false);
      expect(store.has(`auditLogs/manual_${requestId}`)).toBe(false);
    });

    it("requestId 없음 → 기존 경로", async () => {
      const res = await caller.createManualConsultation({
        name: "노키고객",
        phone: "010-9999-8888",
        inboundChannel: "phone_inbound",
      });
      expect(res.success).toBe(true);
      expect(res.id).toMatch(/^manual-/);
      expect(mockCreateAuditLog).toHaveBeenCalledTimes(1);
    });
  });

  describe("일정 (Appointments)", () => {
    it("createAppointment 에 requestId 전달(인자 단언)", async () => {
      const reqId = crypto.randomUUID();
      const now = Date.now();
      await caller.appointments.create({
        consultationId: "c-1",
        customerName: "홍길동",
        phone: "010-1234-5678",
        type: "installation",
        startAt: new Date(now + 3600000).toISOString(),
        endAt: new Date(now + 7200000).toISOString(),
        agentId: "agent-1",
        requestId: reqId,
      });

      expect(mockCreateAppointment).toHaveBeenCalledWith(
        expect.objectContaining({ requestId: reqId })
      );
    });
  });

  describe("견적 (Estimates)", () => {
    it("같은 requestId 두 번 → 견적 create·본문 set 각 1", async () => {
      const requestId = crypto.randomUUID();
      const estInput = {
        consultationId: "c-1",
        planJson: { term: "36개월", monthlyTotal: 30000, updatedAt: "2026-10-16T00:00:00Z" },
        monthlyTotal: 30000,
        createdBy: "agent-1",
        requestId,
      };

      activeTxLog = [];
      const id1 = await saveEstimate(estInput);
      expect(id1).toBe(requestId);

      const writes1 = activeTxLog.filter((x) => x.type !== "get");
      expect(writes1.filter((x) => x.type === "create").length).toBe(1);
      expect(writes1.filter((x) => x.type === "set").length).toBe(1);

      activeTxLog = [];
      const id2 = await saveEstimate(estInput);
      expect(id2).toBe(requestId);
      const writes2 = activeTxLog.filter((x) => x.type !== "get");
      expect(writes2.length).toBe(0);
    });

    it("planJson.updatedAt 만 다른 재시도 → 같은 결과(CONFLICT 아님)", async () => {
      const requestId = crypto.randomUUID();
      const estInput = {
        consultationId: "c-1",
        planJson: { term: "36개월", monthlyTotal: 30000, updatedAt: "2026-10-16T00:00:00Z" },
        monthlyTotal: 30000,
        createdBy: "agent-1",
        requestId,
      };

      await saveEstimate(estInput);
      const res = await saveEstimate({
        ...estInput,
        planJson: { ...estInput.planJson, updatedAt: "2026-10-16T12:34:56Z" },
      });
      expect(res).toBe(requestId);
    });

    it("다른 monthlyTotal → CONFLICT", async () => {
      const requestId = crypto.randomUUID();
      const estInput = {
        consultationId: "c-1",
        planJson: { term: "36개월", monthlyTotal: 30000 },
        monthlyTotal: 30000,
        createdBy: "agent-1",
        requestId,
      };

      await saveEstimate(estInput);
      await expect(
        saveEstimate({ ...estInput, monthlyTotal: 25000 })
      ).rejects.toThrowError(/CONFLICT/);
    });
  });

  describe("통화 (CRM Activities)", () => {
    it("같은 requestId 두 번 → 활동 create 1·카운터 증가 1 / 활동·카운터가 같은 tx 객체", async () => {
      const requestId = crypto.randomUUID();
      const callInput = {
        consultationId: "c-1",
        type: "call" as const,
        note: "통화 상담 진행 완료",
        requestId,
      };

      activeTxLog = [];
      const res1 = await caller.crmActivities.add(callInput);
      expect(res1.success).toBe(true);

      const tx1 = txInstances[txInstances.length - 1];
      const createOps = tx1.writes.filter((w: any) => w.op === "create");
      const setOps = tx1.writes.filter((w: any) => w.op === "set" && w.path.includes("agentAttendances"));
      expect(createOps.length).toBe(1);
      expect(setOps.length).toBe(1);

      activeTxLog = [];
      const res2 = await caller.crmActivities.add(callInput);
      expect(res2.success).toBe(true);
      const writes2 = activeTxLog.filter((x) => x.type !== "get");
      expect(writes2.length).toBe(0);
    });

    it("requestId 없음 두 번 → 기존 incrementTodayCalls 2회", async () => {
      await caller.crmActivities.add({
        consultationId: "c-1",
        type: "call",
        note: "일반 통화 1",
      });
      await caller.crmActivities.add({
        consultationId: "c-1",
        type: "call",
        note: "일반 통화 2",
      });
      expect(mockIncrementTodayCalls).toHaveBeenCalledTimes(2);
    });
  });

  describe("정상 첫 요청은 모두 성공 (거부 없음)", () => {
    it("모든 정상 첫 요청이 오류 없이 완료된다", async () => {
      const leadRes = await caller.createManualConsultation({
        name: "정상고객",
        phone: "010-3333-4444",
        inboundChannel: "phone_inbound",
        requestId: crypto.randomUUID(),
      });
      expect(leadRes.success).toBe(true);

      const estId = crypto.randomUUID();
      const estRes = await saveEstimate({
        consultationId: leadRes.id,
        planJson: { term: "36개월", monthlyTotal: 35000 },
        monthlyTotal: 35000,
        createdBy: "agent-1",
        requestId: estId,
      });
      expect(estRes).toBe(estId);

      const actRes = await caller.crmActivities.add({
        consultationId: leadRes.id,
        type: "call",
        note: "첫 통화",
        requestId: crypto.randomUUID(),
      });
      expect(actRes.success).toBe(true);
    });
  });
});
