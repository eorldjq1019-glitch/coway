import { describe, expect, it, vi } from "vitest";

const mockDocs: Record<string, any> = {};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => ({
      doc: (id: string) => ({
        id,
        get: async () => ({
          id,
          exists: Boolean(mockDocs[id]),
          data: () => mockDocs[id],
        }),
      }),
      where: () => ({
        get: async () => ({ docs: [] }),
      }),
    }),
    getAll: async (...refs: any[]) =>
      refs.map((r) => ({
        id: r.id,
        exists: false,
        data: () => undefined,
      })),
  },
}));

import { encryptLeadField } from "./db/leadCrypto.js";
import { getOperationsLead } from "./db/partnerLeads.js";

describe("partnerLeads.detail getOperationsLead 복호화 및 보안 검증", () => {
  it("암호문 이름·전화·이메일을 받으면 응답 전체에 enc:v1이 없고 이름 복호화 및 전화 마스킹된다", async () => {
    const encName = encryptLeadField("홍길동");
    const encPhone = encryptLeadField("01012345678");
    const encEmail = encryptLeadField("tester@example.com");

    mockDocs["lead-enc-1"] = {
      id: "lead-enc-1",
      name: encName,
      phone: encPhone,
      email: encEmail,
      status: "new",
      priority: "normal",
      createdAt: new Date("2026-10-19T00:00:00Z"),
    };

    const res = await getOperationsLead("lead-enc-1");
    expect(res).not.toBeNull();
    const jsonStr = JSON.stringify(res);
    expect(jsonStr).not.toContain("enc:v1");
    expect(res?.lead.name).toBe("홍길동");
    expect(res?.lead.phone).toBe("010-****-5678");
    expect(res?.lead.email).toBe("te****@example.com");
  });

  it("복호화 실패 시 대체 문구 (복호화 실패)·010-****-****가 적용되고 enc:v1이 남지 않는다", async () => {
    mockDocs["lead-fail-1"] = {
      id: "lead-fail-1",
      name: "enc:v1:corrupt:tag:payload",
      phone: "enc:v1:corrupt:tag:payload",
      email: "enc:v1:corrupt:tag:payload",
      customerName: "enc:v1:extra:tag:payload",
      customerPhone: "enc:v1:extra:tag:payload",
      status: "new",
      createdAt: new Date("2026-10-19T00:00:00Z"),
    };

    const res = await getOperationsLead("lead-fail-1");
    expect(res).not.toBeNull();
    const jsonStr = JSON.stringify(res);
    expect(jsonStr).not.toContain("enc:v1");
    expect(res?.lead.name).toBe("(복호화 실패)");
    expect(res?.lead.phone).toBe("010-****-****");
  });
});
