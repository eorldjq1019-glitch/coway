import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import type { TrpcContext } from "./_core/context.js";
import type { User } from "./db.js";
import * as adminDb from "./db/admin.js";
import * as firebaseToken from "./firebaseToken.js";

vi.mock("./firebaseToken.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken.js")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

const now = new Date();
const president: User = { id: "u-pres", openId: "open-pres", email: "pres@coway.test", role: "president", createdAt: now, updatedAt: now, lastSignedIn: now };
const purged = { id: "u-p", openId: "open-purged", role: "resigned", isPurged: true, createdAt: now, updatedAt: now, lastSignedIn: now } as unknown as User;
const resigned = { id: "u-r", openId: "open-resigned", role: "resigned", createdAt: now, updatedAt: now, lastSignedIn: now } as unknown as User;
const users: Record<string, User> = { "open-pres": president, "open-purged": purged, "open-resigned": resigned };

function caller() {
  vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({ user_id: president.openId, email: president.email ?? undefined, auth_time: Math.floor(Date.now() / 1000) } as never);
  const ctx: TrpcContext = { user: null, req: { headers: { authorization: "Bearer open-pres" } } as unknown as TrpcContext["req"], res: {} as TrpcContext["res"] };
  return appRouter.createCaller(ctx);
}

describe("개인정보 파기 계정 복구 차단", () => {
  let updateSpy: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(adminDb, "getUserByOpenId").mockImplementation(async (openId: string) => users[openId]);
    updateSpy = vi.spyOn(adminDb, "updateUserRole").mockResolvedValue();
    vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();
    vi.spyOn(adminDb, "upsertUser").mockResolvedValue();
    vi.spyOn(adminDb, "bumpSessionVersion").mockResolvedValue();
  });

  it("isPurged 계정 역할 변경 → FORBIDDEN, 쓰기 0회", async () => {
    await expect(caller().admin.setUserRole({ openId: "open-purged", role: "agent" })).rejects.toThrow("개인정보가 파기된 계정은 복구할 수 없습니다.");
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it("일반 resigned 계정은 정상 복구", async () => {
    await expect(caller().admin.setUserRole({ openId: "open-resigned", role: "agent" })).resolves.toEqual({ success: true });
    expect(updateSpy).toHaveBeenCalledTimes(1);
  });
});
