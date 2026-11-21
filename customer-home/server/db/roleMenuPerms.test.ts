import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const mockStore = new Map<string, any>();
let failAudit = false;
let simulateGetError = false;
let simulateGetTimeout = false;

vi.mock("../_core/firestore.js", () => {
  return {
    firestore: {
      collection: (colName: string) => ({
        doc: (docId: string) => {
          const docPath = `${colName}/${docId}`;
          return {
            path: docPath,
            id: docId,
            get: async () => {
              if (simulateGetError) throw new Error("Firestore read network crash");
              if (simulateGetTimeout) {
                await new Promise((r) => setTimeout(r, 2000));
              }
              const data = mockStore.get(docPath);
              return {
                id: docId,
                exists: Boolean(data),
                data: () => data,
              };
            },
            set: async (val: any) => {
              mockStore.set(docPath, val);
            },
          };
        },
      }),
      runTransaction: async (cb: (tx: any) => Promise<any>) => {
        const localWrites = new Map<string, any>();
        const tx = {
          get: async (ref: any) => {
            const data = localWrites.has(ref.path) ? localWrites.get(ref.path) : mockStore.get(ref.path);
            return {
              id: ref.id,
              exists: Boolean(data),
              data: () => data,
            };
          },
          set: (ref: any, data: any) => {
            localWrites.set(ref.path, data);
          },
          create: (ref: any, data: any) => {
            if (failAudit && ref.path.startsWith("auditLogs/")) {
              throw new Error("Audit log insert failed");
            }
            localWrites.set(ref.path, data);
          },
        };

        const result = await cb(tx);
        // Commit local writes to mockStore
        for (const [k, v] of localWrites) {
          mockStore.set(k, v);
        }
        return result;
      },
    },
  };
});

import {
  getRoleMenuGrants,
  saveRoleMenuGrants,
  menuGrantsForRole,
  __resetRoleMenuCache,
} from "./roleMenuPerms";
import { defaultGrants, MENU_IDS } from "../../shared/roleMenuPerms";

describe("server/db/roleMenuPerms (PL-RP1-2)", () => {
  beforeEach(() => {
    mockStore.clear();
    failAudit = false;
    simulateGetError = false;
    simulateGetTimeout = false;
    __resetRoleMenuCache();
  });

  it("문서 부재 시 version: 0, defaultGrants 반환, degraded: false", async () => {
    const res = await getRoleMenuGrants();
    expect(res.version).toBe(0);
    expect(res.degraded).toBe(false);
    expect(res.grants).toEqual(defaultGrants());
  });

  it("expectedVersion: 0 으로 최초 저장 시 version: 1 로 생성되고 감사로그가 기록된다", async () => {
    const newGrants = defaultGrants();
    newGrants.insights.agent = true; // agent에게 운영 대시보드 허용

    const saveRes = await saveRoleMenuGrants({
      grants: newGrants,
      expectedVersion: 0,
      actorId: "pres-001",
      actorEmail: "pres@coway.test",
    });

    expect(saveRes.version).toBe(1);
    expect(saveRes.success).toBe(true);

    const doc = mockStore.get("systemConfigs/roleMenuPermissions");
    expect(doc).toBeDefined();
    expect(doc.version).toBe(1);
    expect(doc.grants.insights.agent).toBe(true);

    // 감사로그 확인
    const auditEntries = Array.from(mockStore.entries()).filter(([k]) => k.startsWith("auditLogs/"));
    expect(auditEntries.length).toBe(1);
    expect(auditEntries[0][1].action).toBe("roleMenuPerms.update");
    expect(auditEntries[0][1].actorId).toBe("pres-001");
    expect(auditEntries[0][1].afterJson.changedKeys).toContain("insights.agent:false->true");
  });

  it("저장 후 조회 시 변경된 내용과 새 버전이 반영된다", async () => {
    const newGrants = defaultGrants();
    newGrants.insights.agent = true;

    await saveRoleMenuGrants({
      grants: newGrants,
      expectedVersion: 0,
      actorId: "pres-001",
    });

    const readRes = await getRoleMenuGrants();
    expect(readRes.version).toBe(1);
    expect(readRes.degraded).toBe(false);
    expect(readRes.grants.insights.agent).toBe(true);
  });

  it("버전 불일치 시 CONFLICT 예외 발생, 문서 쓰기 0건, 감사로그 0건", async () => {
    // 현재 version 0 인데 expectedVersion 1 전달
    await expect(
      saveRoleMenuGrants({
        grants: defaultGrants(),
        expectedVersion: 1,
        actorId: "pres-001",
      })
    ).rejects.toThrow();

    expect(mockStore.has("systemConfigs/roleMenuPermissions")).toBe(false);
    const audits = Array.from(mockStore.keys()).filter((k) => k.startsWith("auditLogs/"));
    expect(audits.length).toBe(0);
  });

  it("감사로그 쓰기 실패 시 트랜잭션 롤백으로 문서가 미변경 상태 유지된다", async () => {
    failAudit = true;
    await expect(
      saveRoleMenuGrants({
        grants: defaultGrants(),
        expectedVersion: 0,
        actorId: "pres-001",
      })
    ).rejects.toThrow("Audit log insert failed");

    expect(mockStore.has("systemConfigs/roleMenuPermissions")).toBe(false);
  });

  it("Firestore 조회 예외 발생 시 fail-closed (현장 3직급 전부 false, degraded: true, version: null)", async () => {
    simulateGetError = true;
    const res = await getRoleMenuGrants();
    expect(res.degraded).toBe(true);
    expect(res.version).toBeNull();
    for (const id of MENU_IDS) {
      expect(res.grants[id].agent).toBe(false);
      expect(res.grants[id].manager).toBe(false);
      expect(res.grants[id].branch_manager).toBe(false);
    }

    // degraded 결과는 캐시되지 않으므로 다음 호출에서 정상 복구되면 정상 조회됨
    simulateGetError = false;
    const recovered = await getRoleMenuGrants();
    expect(recovered.degraded).toBe(false);
    expect(recovered.version).toBe(0);
    expect(recovered.grants).toEqual(defaultGrants());
  });

  it("menuGrantsForRole: 직급별 19개 접근 권한 맵 계산", async () => {
    // president는 전부 true
    const presGrants = await menuGrantsForRole("president");
    for (const id of MENU_IDS) {
      expect(presGrants[id]).toBe(true);
    }

    // agent는 기본 5개만 true
    const agentGrants = await menuGrantsForRole("agent");
    expect(agentGrants.dashboard).toBe(true);
    expect(agentGrants.inbox).toBe(true);
    expect(agentGrants.customers).toBe(true);
    expect(agentGrants.partnerLeads).toBe(true);
    expect(agentGrants.partnerDashboard).toBe(true);
    expect(agentGrants.partnerReferrals).toBe(false);
    expect(agentGrants.insights).toBe(false);
    expect(agentGrants.auditLogs).toBe(false);
  });

  it("옛 저장 문서(partnerDashboard 키 없음)를 읽으면 partnerDashboard 는 기본 줄", async () => {
    const oldGrants = { ...defaultGrants() } as Record<string, unknown>;
    delete oldGrants.partnerDashboard;
    mockStore.set("systemConfigs/roleMenuPermissions", { grants: oldGrants, version: 3 });

    const res = await getRoleMenuGrants();
    expect(res.version).toBe(3);
    expect(res.grants.partnerDashboard).toEqual({ agent: true, manager: true, branch_manager: true });
    expect(res.grants.inbox.agent).toBe(true);
  });
});
