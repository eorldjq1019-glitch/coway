import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  checkAppointmentOverlap,
  createAppointment,
  getUpcomingAppointmentsForNotification,
  generateIcsFeed,
  listAppointments,
  type Appointment,
} from "./db/appointments.js";
import { listUsers } from "./db/admin.users.js";
import { decryptLeadField } from "./db/leadCrypto.js";

const store = new Map<string, any>();
const mockAdd = vi.fn().mockResolvedValue({ id: "appt-new-123" });
const mockGet = vi.fn(async () => ({
  docs: Array.from(store.entries()).map(([id, d]) => ({
    id,
    data: () => d,
  })),
}));

vi.mock("./db/admin.users.js", () => ({
  listUsers: vi.fn(),
}));

let currentLimit: number | undefined = undefined;

const mockQuery: any = {
  _isQuery: true,
  where: vi.fn(() => mockQuery),
  orderBy: vi.fn(() => mockQuery),
  limit: vi.fn((n: number) => {
    currentLimit = n;
    return mockQuery;
  }),
  get: vi.fn(async () => {
    const res = await mockGet();
    if (res && Array.isArray(res.docs) && currentLimit !== undefined) {
      return { ...res, docs: res.docs.slice(0, currentLimit) };
    }
    return res;
  }),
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
  limit: vi.fn((n: number) => {
    currentLimit = n;
    return mockQuery;
  }),
  add: mockAdd,
  get: vi.fn(async () => mockQuery.get()),
  doc: vi.fn((id?: string) => createDocRef(id || "appt-new-123")),
};

let txQueue: Promise<any> = Promise.resolve();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => mockCol),
    runTransaction: vi.fn(async (fn: any) => {
      const run = async () => {
        const tx = {
          get: vi.fn(async (refOrQuery: any) => {
            if (refOrQuery && refOrQuery._isDocRef) {
              const data = store.get(refOrQuery.id);
              return {
                exists: data !== undefined,
                id: refOrQuery.id,
                data: () => data,
              };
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
      };

      const execute = txQueue.then(run, run);
      txQueue = execute.catch(() => {});
      return await execute;
    }),
  },
}));

describe("M8: Appointments, Overlap Prevention & iCal Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.clear();
    currentLimit = undefined;
  });

  it("1. 일정 겹침 방지: 동일 상담원의 중복 시간대 배정을 차단한다", async () => {
    const existingStart = new Date("2026-09-04T10:00:00.000Z");
    const existingEnd = new Date("2026-09-04T11:00:00.000Z");

    mockGet.mockResolvedValueOnce({
      docs: [
        {
          id: "appt-1",
          data: () => ({
            agentId: "agent-1",
            status: "scheduled",
            startAt: existingStart,
            endAt: existingEnd,
          }),
        },
      ],
    });

    // 10:30 ~ 11:30 (기존 10:00~11:00과 30분 겹침) -> 차단되어야 함
    const overlapStart = new Date("2026-09-04T10:30:00.000Z");
    const overlapEnd = new Date("2026-09-04T11:30:00.000Z");

    await expect(
      createAppointment({
        consultationId: "c-100",
        customerName: "홍길동",
        phone: "01012345678",
        type: "installation",
        startAt: overlapStart,
        endAt: overlapEnd,
        agentId: "agent-1",
      })
    ).rejects.toThrow("선택하신 시간대에 이미 다른 예약 일정이 배정되어 있습니다.");
  });

  it("2. 비중복 시간대 배정 시 정상 저장 성공", async () => {
    mockGet.mockResolvedValueOnce({ docs: [] });

    const newStart = new Date("2026-09-04T14:00:00.000Z");
    const newEnd = new Date("2026-09-04T15:00:00.000Z");

    const id = await createAppointment({
      consultationId: "c-200",
      customerName: "이몽룡",
      phone: "01098765432",
      type: "home_visit",
      startAt: newStart,
      endAt: newEnd,
      agentId: "agent-1",
    });

    expect(id).toBe("appt-new-123");
    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        customerName: expect.stringMatching(/^enc:v1:/),
        type: "home_visit",
        status: "scheduled",
      })
    );
    expect(decryptLeadField(mockAdd.mock.calls[0][0].customerName)).toBe("이몽룡");
  });

  it("3. 전날 알림 대상 판정: 20시간~48시간 이내 도래하는 일정만 추출", () => {
    const now = new Date("2026-09-04T10:00:00.000Z");

    const testAppointments: Appointment[] = [
      { id: "a1", consultationId: "c1", customerName: "임박고객", phone: "01011112222", type: "installation", startAt: new Date(now.getTime() + 2 * 3600 * 1000), endAt: new Date(now.getTime() + 3 * 3600 * 1000), agentId: "ag1", status: "scheduled", createdAt: now },
      { id: "a2", consultationId: "c2", customerName: "내일방문고객", phone: "01033334444", type: "home_visit", startAt: new Date(now.getTime() + 24 * 3600 * 1000), endAt: new Date(now.getTime() + 25 * 3600 * 1000), agentId: "ag1", status: "scheduled", createdAt: now },
      { id: "a3", consultationId: "c3", customerName: "3일뒤고객", phone: "01055556666", type: "installation", startAt: new Date(now.getTime() + 72 * 3600 * 1000), endAt: new Date(now.getTime() + 73 * 3600 * 1000), agentId: "ag1", status: "scheduled", createdAt: now },
    ];

    const alerts = getUpcomingAppointmentsForNotification(testAppointments, now);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].id).toBe("a2");
    expect(alerts[0].customerName).toBe("내일방문고객");
  });

  it("4. iCal 피드 규격(RFC 5545) 표준 형식 생성 검증", async () => {
    mockGet.mockResolvedValueOnce({
      docs: [
        {
          id: "appt-ical-1",
          data: () => ({
            consultationId: "c-ical",
            customerName: "성춘향",
            phone: "01088889999",
            type: "installation",
            startAt: new Date("2026-09-05T10:00:00.000Z"),
            endAt: new Date("2026-09-05T11:00:00.000Z"),
            agentId: "ag-pro",
            agentName: "김프로",
            status: "scheduled",
          }),
        },
      ],
    });

    const icsContent = await generateIcsFeed("ag-pro");

    expect(icsContent).toContain("BEGIN:VCALENDAR");
    expect(icsContent).toContain("VERSION:2.0");
    expect(icsContent).toContain("BEGIN:VEVENT");
    expect(icsContent).toContain("SUMMARY:[코웨이 설치] 성춘향 고객님");
    expect(icsContent).toContain("STATUS:CONFIRMED");
    expect(icsContent).toContain("END:VEVENT");
    expect(icsContent).toContain("END:VCALENDAR");
  });

  it("5. 청크 2개(31명) 병합 정렬: startAt 오름차순 정렬 및 기간 밖 문서 제외", async () => {
    const agents = Array.from({ length: 31 }, (_, i) => ({ openId: `ag-${i + 1}`, branchId: "b-1" }));
    vi.mocked(listUsers).mockResolvedValue(agents as any);
    const from = new Date("2026-09-10T00:00:00Z"), to = new Date("2026-09-20T00:00:00Z");
    const d = (id: string, iso: string, agentId: string) => ({
      id, data: () => ({ consultationId: "c", customerName: id, startAt: new Date(iso), endAt: new Date(iso), agentId }),
    });
    mockGet
      .mockResolvedValueOnce({ docs: [d("a2", "2026-09-15T12:00:00Z", "ag-1"), d("out-past", "2026-08-01T00:00:00Z", "ag-2")] })
      .mockResolvedValueOnce({ docs: [d("a1", "2026-09-12T09:00:00Z", "ag-31"), d("out-fut", "2026-10-01T00:00:00Z", "ag-31")] });
    const res = await listAppointments({ branchId: "b-1", start: from, end: to });
    expect(res.map((r) => r.id)).toEqual(["a1", "a2"]);
    expect(res[0].startAt.getTime()).toBeLessThan(res[1].startAt.getTime());
  });

  it("6. [NEW] 101번째 겹침 예약(목 문서 101개)도 거부한다 (limit(100) 없음)", async () => {
    const existingStart = new Date("2026-09-04T10:00:00.000Z");
    const existingEnd = new Date("2026-09-04T11:00:00.000Z");
    // 0~99번: 겹치지 않는 시간대 (08:00~09:00)
    // 100번째(101개째): 10:00~11:00 (10:30~11:30과 겹침)
    const docs = Array.from({ length: 101 }, (_, i) => ({
      id: `appt-${i}`,
      data: () => ({
        agentId: "agent-x",
        status: "scheduled",
        startAt: i < 100 ? new Date("2026-09-04T08:00:00.000Z") : existingStart,
        endAt: i < 100 ? new Date("2026-09-04T09:00:00.000Z") : existingEnd,
      }),
    }));
    mockGet.mockResolvedValueOnce({ docs });

    await expect(
      createAppointment({
        consultationId: "c-101",
        customerName: "테스트",
        phone: "01012340000",
        type: "installation",
        startAt: new Date("2026-09-04T10:30:00.000Z"),
        endAt: new Date("2026-09-04T11:30:00.000Z"),
        agentId: "agent-x",
      })
    ).rejects.toThrow("선택하신 시간대에 이미 다른 예약 일정이 배정되어 있습니다.");
  });

  it("7. [NEW] 같은 requestId 다른 시간(다른 bodyHash) → CONFLICT", async () => {
    mockGet.mockResolvedValueOnce({ docs: [] });
    store.set("req-id-123", { bodyHash: "different-hash-xxxx" });

    await expect(
      createAppointment({
        consultationId: "c-req1",
        customerName: "멱등테스트",
        phone: "01099990000",
        type: "installation",
        startAt: new Date("2026-09-05T10:00:00.000Z"),
        endAt: new Date("2026-09-05T11:00:00.000Z"),
        agentId: "agent-y",
        requestId: "req-id-123",
      })
    ).rejects.toThrow(/CONFLICT/);
  });

  it("8. [NEW] 동시 2건 직렬화: 같은 시간대 동시 배정 시 하나만 성공하고 다른 하나는 CONFLICT", async () => {
    mockGet.mockImplementation(async () => ({
      docs: Array.from(store.entries()).map(([id, d]) => ({
        id,
        data: () => d,
      })),
    }));

    const slotStart = new Date("2026-09-06T14:00:00.000Z");
    const slotEnd = new Date("2026-09-06T15:00:00.000Z");

    const p1 = createAppointment({
      consultationId: "c-conc-1",
      customerName: "고객1",
      phone: "01011112222",
      type: "installation",
      startAt: slotStart,
      endAt: slotEnd,
      agentId: "agent-sim",
      requestId: "req-conc-1",
    });

    const p2 = createAppointment({
      consultationId: "c-conc-2",
      customerName: "고객2",
      phone: "01033334444",
      type: "installation",
      startAt: slotStart,
      endAt: slotEnd,
      agentId: "agent-sim",
      requestId: "req-conc-2",
    });

    const results = await Promise.allSettled([p1, p2]);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    if (rejected[0].status === "rejected") {
      expect(rejected[0].reason?.message || String(rejected[0].reason)).toMatch(/선택하신 시간대에 이미 다른 예약 일정이 배정되어 있습니다|CONFLICT/);
    }
  });

  it("9. 선택 필드 전부 생략한 입력으로 create가 성공하고 저장 객체에 undefined가 없다", async () => {
    mockGet.mockResolvedValueOnce({ docs: [] });

    const newStart = new Date("2026-09-07T14:00:00.000Z");
    const newEnd = new Date("2026-09-07T15:00:00.000Z");

    const id = await createAppointment({
      consultationId: "c-optional-omit",
      customerName: "생략테스트",
      phone: "01099998888",
      type: "home_visit",
      startAt: newStart,
      endAt: newEnd,
      agentId: "agent-1",
      address: null as any,
      notes: null as any,
      agentName: null as any,
    });

    expect(id).toBe("appt-new-123");
    expect(mockAdd).toHaveBeenCalled();
    const lastCall = mockAdd.mock.calls[mockAdd.mock.calls.length - 1][0];

    for (const [key, val] of Object.entries(lastCall)) {
      expect(val).not.toBeUndefined();
    }
  });

  it("10. iCal 피드 RFC 5545 이스케이프: 이름에 개행, 세미콜론, 쉼표, 역슬래시가 포함될 때 올바르게 이스케이프", async () => {
    mockGet.mockResolvedValueOnce({
      docs: [
        {
          id: "appt-escape-1",
          data: () => ({
            consultationId: "c-esc",
            customerName: "홍\r\n길동;,\\",
            phone: "01088889999",
            type: "installation",
            startAt: new Date("2026-09-05T10:00:00.000Z"),
            endAt: new Date("2026-09-05T11:00:00.000Z"),
            agentId: "ag-pro",
            agentName: "김\r\n프로;,\\",
            address: "서울시 강남구",
            status: "scheduled",
          }),
        },
      ],
    });

    const icsContent = await generateIcsFeed("ag-pro");
    expect(icsContent).toContain("SUMMARY:[코웨이 설치] 홍\\n길동\\;\\,\\\\ 고객님");
    expect(icsContent).toContain("DESCRIPTION:고객: 홍\\n길동\\;\\,\\\\\\n연락처: 010-****-9999\\n주소: 서울시 강남구\\n담당: 김\\n프로\\;\\,\\\\");
  });
});
