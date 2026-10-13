import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import http from "http";
import crypto from "crypto";
import { createApp } from "./_core/app.js";

const mockAppointments = [
  {
    id: "appt-1",
    consultationId: "cons-1",
    customerName: "홍길동",
    phone: "01012345678",
    address: "서울특별시 강남구 역삼동 123-45",
    type: "installation" as const,
    startAt: new Date(Date.now() + 3600 * 1000),
    endAt: new Date(Date.now() + 7200 * 1000),
    agentId: "agent-kim",
    agentName: "김상담",
    status: "scheduled" as const,
  },
  {
    id: "appt-2",
    consultationId: "cons-2",
    customerName: "박철수",
    phone: "01098765432",
    address: "부산광역시 해운대구 우동 987",
    type: "home_visit" as const,
    startAt: new Date(Date.now() + 3600 * 1000),
    endAt: new Date(Date.now() + 7200 * 1000),
    agentId: "agent-park",
    agentName: "박상담",
    status: "scheduled" as const,
  },
];

let currentAgentFilter: string | null = null;

vi.mock("./_core/firestore.js", () => {
  const queryObj: any = {
    where: vi.fn((field: string, _op: string, val: string) => {
      if (field === "agentId") {
        currentAgentFilter = val;
      }
      return queryObj;
    }),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    get: vi.fn(async () => {
      let filtered = mockAppointments;
      if (currentAgentFilter) {
        filtered = mockAppointments.filter((a) => a.agentId === currentAgentFilter);
      }
      return {
        docs: filtered.map((a) => ({
          id: a.id,
          data: () => ({
            ...a,
            startAt: { toDate: () => a.startAt },
            endAt: { toDate: () => a.endAt },
            createdAt: { toDate: () => new Date() },
          }),
        })),
      };
    }),
  };

  return {
    firestore: {
      collection: vi.fn(() => {
        currentAgentFilter = null;
        return queryObj;
      }),
    },
  };
});

describe("M35a: Calendar ICS Feed Security Tests", () => {
  const TEST_SECRET = "test-calendar-secret-key-32chars-min!!";
  let server: http.Server;
  let baseUrl: string;

  beforeEach(async () => {
    process.env.CALENDAR_FEED_SECRET = TEST_SECRET;
    const { app } = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as any).port;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  function makeToken(assigneeId: string, expiresAt: number, secret = TEST_SECRET): string {
    const sig = crypto.createHmac("sha256", secret).update(`${assigneeId}:${expiresAt}`).digest("hex");
    return `${assigneeId}.${expiresAt}.${sig}`;
  }

  it("returns 401 when token is missing", async () => {
    const res = await fetch(`${baseUrl}/api/calendar.ics`);
    expect(res.status).toBe(401);
  });

  it("returns 401 when token has an invalid signature", async () => {
    const badToken = makeToken("agent-kim", Date.now() + 3600 * 1000, "wrong-secret-key-at-least-32-chars!!");
    const res = await fetch(`${baseUrl}/api/calendar.ics?token=${badToken}`);
    expect(res.status).toBe(401);
  });

  it("returns 401 when token is expired", async () => {
    const expiredToken = makeToken("agent-kim", Date.now() - 60 * 1000);
    const res = await fetch(`${baseUrl}/api/calendar.ics?token=${expiredToken}`);
    expect(res.status).toBe(401);
  });

  it("returns 200 with scoped appointments and masked phone/truncated address", async () => {
    const validToken = makeToken("agent-kim", Date.now() + 3600 * 1000);
    const res = await fetch(`${baseUrl}/api/calendar.ics?token=${validToken}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/calendar");

    const text = await res.text();
    // Includes agent-kim's appointment
    expect(text).toContain("홍길동");
    // Masks phone number
    expect(text).toContain("010-****-5678");
    expect(text).not.toContain("01012345678");
    // Truncates address to city/district
    expect(text).toContain("서울특별시 강남구");
    expect(text).not.toContain("역삼동 123-45");

    // Does NOT include other agent's appointment
    expect(text).not.toContain("박철수");
    expect(text).not.toContain("agent-park");
  });

  it("returns Cache-Control no-store and Referrer-Policy no-referrer headers on successful response", async () => {
    const validToken = makeToken("agent-kim", Date.now() + 3600 * 1000);
    const res = await fetch(`${baseUrl}/api/calendar.ics?token=${validToken}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("returns all appointments when requested with 'all' token", async () => {
    const allToken = makeToken("all", Date.now() + 3600 * 1000);
    const res = await fetch(`${baseUrl}/api/calendar.ics?token=${allToken}`);
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain("홍길동");
    expect(text).toContain("박철수");
  });
});
