import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  APPOINTMENT_PII_FIELDS,
  encryptAppointmentPii,
  decryptAppointmentPii,
} from "./db/appointmentCrypto.js";
import { createAppointment, listAppointments } from "./db/appointments.js";
import { firestore } from "./_core/firestore.js";
import { decryptLeadField, encryptLeadField } from "./db/leadCrypto.js";
import { createHash } from "node:crypto";
import { normalizePhoneKr } from "../shared/phoneNormalize.js";

const store = new Map<string, any>();
const mockAdd = vi.fn().mockResolvedValue({ id: "appt-new-123" });
const mockGet = vi.fn(async () => ({
  docs: Array.from(store.entries()).map(([id, d]) => ({
    id,
    data: () => d,
  })),
}));

const mockQuery: any = {
  _isQuery: true,
  where: vi.fn(() => mockQuery),
  orderBy: vi.fn(() => mockQuery),
  limit: vi.fn(() => mockQuery),
  get: vi.fn(async () => mockGet()),
};

const createDocRef = (id: string) => ({
  _isDocRef: true,
  id,
  get: vi.fn(async () => {
    const data = store.get(id);
    return { exists: data !== undefined, id, data: () => data };
  }),
  set: vi.fn(async (data: any) => {
    store.set(id, data);
    mockAdd(data);
  }),
});

const mockCol: any = {
  where: vi.fn(() => mockQuery),
  orderBy: vi.fn(() => mockQuery),
  limit: vi.fn(() => mockQuery),
  add: mockAdd,
  get: vi.fn(async () => mockQuery.get()),
  doc: vi.fn((id?: string) => createDocRef(id || "appt-new-123")),
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => mockCol),
    runTransaction: vi.fn(async (fn: any) => {
      const tx = {
        get: vi.fn(async (refOrQuery: any) => {
          if (refOrQuery && refOrQuery._isDocRef) {
            const data = store.get(refOrQuery.id);
            return { exists: data !== undefined, id: refOrQuery.id, data: () => data };
          }
          if (refOrQuery && refOrQuery._isQuery) {
            return await refOrQuery.get();
          }
          return await mockGet();
        }),
        set: vi.fn((ref: any, data: any) => {
          store.set(ref.id, data);
          mockAdd(data);
        }),
        create: vi.fn((ref: any, data: any) => {
          if (store.has(ref.id)) {
            const err: any = new Error("Document already exists");
            err.code = 6;
            throw err;
          }
          store.set(ref.id, data);
          mockAdd(data);
        }),
      };
      return await fn(tx);
    }),
  },
}));

vi.mock("./db/admin.users.js", () => ({
  listUsers: vi.fn().mockResolvedValue([]),
}));

describe("FX-B1: appointmentCrypto tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.clear();
  });

  it("(a) 암호화 후 PII 필드가 enc:v1: 로 시작, 복호화하면 원문 + agentName은 보존", () => {
    const raw = {
      customerName: "홍길동",
      phone: "010-1234-5678",
      address: "서울시 강남구 테헤란로 1",
      notes: "방문 전 연락 필수",
      agentName: "김상담",
      agentId: "agent-1",
    };

    const enc = encryptAppointmentPii(raw);
    for (const f of APPOINTMENT_PII_FIELDS) {
      expect(enc[f]).toMatch(/^enc:v1:/);
    }
    expect(enc.agentName).toBe("김상담");
    expect(enc.agentId).toBe("agent-1");

    const dec = decryptAppointmentPii(enc);
    expect(dec.customerName).toBe("홍길동");
    expect(dec.phone).toBe("010-1234-5678");
    expect(dec.address).toBe("서울시 강남구 테헤란로 1");
    expect(dec.notes).toBe("방문 전 연락 필수");
    expect(dec.agentName).toBe("김상담");
  });

  it("(b) 이미 enc:v1 값은 두 번 암호화되지 않음", () => {
    const alreadyEncPhone = encryptLeadField("010-9999-8888");
    const raw = {
      customerName: "김철수",
      phone: alreadyEncPhone,
      address: "부산시",
    };

    const enc = encryptAppointmentPii(raw);
    expect(enc.phone).toBe(alreadyEncPhone);
    expect(enc.phone).not.toMatch(/^enc:v1:enc:v1:/);
  });

  it("(c) 평문 옛 문서는 decrypt 가 그대로 통과", () => {
    const legacyDoc = {
      customerName: "옛날고객",
      phone: "010-5555-6666",
      address: "대구시 중구",
      notes: "메모",
      agentName: "상담원",
      status: "scheduled",
    };

    const dec = decryptAppointmentPii(legacyDoc);
    expect(dec).toEqual(legacyDoc);
  });

  it("(d) createAppointment 로 저장한 문서의 phone 이 enc:v1: 이고 bodyHash 는 평문 기준 해시와 같음", async () => {
    mockGet.mockResolvedValueOnce({ docs: [] });

    const startAt = new Date("2026-10-12T10:00:00.000Z");
    const endAt = new Date("2026-10-12T11:00:00.000Z");
    const phone = "01012345678";
    const phoneNorm = normalizePhoneKr(phone) || phone;
    const expectedBodyHash = createHash("sha256")
      .update(`ag-1|${startAt.toISOString()}|${endAt.toISOString()}|${phoneNorm}`)
      .digest("hex");

    const id = await createAppointment({
      consultationId: "c-crypto-1",
      customerName: "암호화고객",
      phone,
      type: "installation",
      startAt,
      endAt,
      agentId: "ag-1",
      requestId: "req-crypto-1",
    });

    const saved = store.get(id);
    expect(saved).toBeDefined();
    expect(saved.phone).toMatch(/^enc:v1:/);
    expect(decryptLeadField(saved.phone)).toBe(phoneNorm);
    expect(saved.customerName).toMatch(/^enc:v1:/);
    expect(decryptLeadField(saved.customerName)).toBe("암호화고객");
    expect(saved.bodyHash).toBe(expectedBodyHash);
  });

  it("(e) bodyHash 없는 옛 문서(phone 평문)와 (phone 암호문) 둘 다 같은 요청 재시도 시 CONFLICT 없이 같은 id 반환", async () => {
    mockGet.mockResolvedValue({ docs: [] });

    const startAt = new Date("2026-10-15T14:00:00.000Z");
    const endAt = new Date("2026-10-15T15:00:00.000Z");
    const phone = "010-7777-8888";
    const phoneNorm = normalizePhoneKr(phone) || phone;

    // 1) 옛 문서 (phone 평문, bodyHash 없음)
    store.set("req-legacy-plain", {
      agentId: "ag-legacy",
      startAt,
      endAt,
      phone: phoneNorm,
      status: "scheduled",
    });

    const res1 = await createAppointment({
      consultationId: "c-legacy-plain",
      customerName: "평문고객",
      phone,
      type: "installation",
      startAt,
      endAt,
      agentId: "ag-legacy",
      requestId: "req-legacy-plain",
    });
    expect(res1).toBe("req-legacy-plain");

    // 2) 옛 문서 (phone 암호문, bodyHash 없음)
    store.set("req-legacy-enc", {
      agentId: "ag-legacy-2",
      startAt,
      endAt,
      phone: encryptLeadField(phoneNorm),
      status: "scheduled",
    });

    const res2 = await createAppointment({
      consultationId: "c-legacy-enc",
      customerName: "암호문고객",
      phone,
      type: "installation",
      startAt,
      endAt,
      agentId: "ag-legacy-2",
      requestId: "req-legacy-enc",
    });
    expect(res2).toBe("req-legacy-enc");
  });

  it("(f) listAppointments 결과의 phone 이 마스킹된 평문 형식(enc 문자열 아님)", async () => {
    const phoneEnc = encryptLeadField("010-1234-5678");
    mockGet.mockResolvedValueOnce({
      docs: [
        {
          id: "appt-list-enc",
          data: () => ({
            consultationId: "c-list-1",
            customerName: encryptLeadField("목록고객"),
            phone: phoneEnc,
            address: encryptLeadField("서울시 강남구"),
            notes: encryptLeadField("메모내용"),
            startAt: new Date("2026-10-12T10:00:00.000Z"),
            endAt: new Date("2026-10-12T11:00:00.000Z"),
            agentId: "ag-list",
            status: "scheduled",
          }),
        },
      ],
    });

    const results = await listAppointments({ agentId: "ag-list" });
    expect(results).toHaveLength(1);
    expect(results[0].customerName).toBe("목록고객");
    expect(results[0].phone).toBe("010-****-5678");
    expect(results[0].phone).not.toMatch(/^enc:v1:/);
    expect(results[0].address).toBe("서울시 강남구");
    expect(results[0].notes).toBe("메모내용");
  });
});
