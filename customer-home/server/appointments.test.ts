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

const mockAdd = vi.fn().mockResolvedValue({ id: "appt-new-123" });
const mockGet = vi.fn();

vi.mock("./db/admin.users.js", () => ({
  listUsers: vi.fn(),
}));

const mockCol: any = {
  where: vi.fn().mockReturnThis(),
  orderBy: vi.fn().mockReturnThis(),
  limit: vi.fn().mockReturnThis(),
  add: mockAdd,
  get: mockGet,
  doc: vi.fn((id?: string) => ({
    id: id || "appt-new-123",
    get: vi.fn(async () => ({ exists: false, data: () => null })),
    set: vi.fn(async (data: any) => mockAdd(data)),
  })),
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => mockCol),
    runTransaction: vi.fn(async (fn: any) => {
      const tx = {
        get: vi.fn(async (refOrQuery: any) => {
          if (typeof refOrQuery?.get === "function" && refOrQuery !== mockCol) {
            return await refOrQuery.get();
          }
          return await mockGet();
        }),
        set: vi.fn((ref: any, data: any) => {
          mockAdd(data);
        }),
        create: vi.fn((ref: any, data: any) => {
          mockAdd(data);
        }),
      };
      return await fn(tx);
    }),
  },
}));

describe("M8: Appointments, Overlap Prevention & iCal Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
        customerName: "이몽룡",
        type: "home_visit",
        status: "scheduled",
      })
    );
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
});
