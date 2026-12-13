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
  {
    id: "appt-3",
    consultationId: "cons-3",
    customerName: "홍\r\n길동;,\\",
    phone: "01055556666",
    address: "서울특별시 서초구 반포동 1",
    type: "installation" as const,
    startAt: new Date(Date.now() + 3600 * 1000),
    endAt: new Date(Date.now() + 7200 * 1000),
    agentId: "agent-esc",
    agentName: "상담\r\n사;,\\",
    status: "scheduled" as const,
  },
  {
    id: "appt-dot",
    consultationId: "cons-dot",
    customerName: "점고객",
    phone: "01077778888",
    address: "대전광역시 유성구 1",
    type: "installation" as const,
    startAt: new Date(Date.now() + 3600 * 1000),
    endAt: new Date(Date.now() + 7200 * 1000),
    agentId: "agent.kim",
    agentName: "김점",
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

const mockUsers: Record<string, any> = {
  "agent-kim": { openId: "agent-kim", role: "agent", sessionVersion: 1, workStatus: "active" },
  "agent-park": { openId: "agent-park", role: "agent", sessionVersion: 1, workStatus: "active" },
  "agent-esc": { openId: "agent-esc", role: "agent", sessionVersion: 1, workStatus: "active" },
  "agent.kim": { openId: "agent.kim", role: "agent", sessionVersion: 1, workStatus: "active" },
  "pres-1": { openId: "pres-1", role: "president", sessionVersion: 1, workStatus: "active" },
  "pres.ident": { openId: "pres.ident", role: "president", sessionVersion: 1, workStatus: "active" },
  "manager-1": { openId: "manager-1", role: "manager", sessionVersion: 1, workStatus: "active" },
  "resigned-user": { openId: "resigned-user", role: "resigned", sessionVersion: 1, workStatus: "resigned" },
  "revoked-user": { openId: "revoked-user", role: "revoked", sessionVersion: 1, workStatus: "revoked" },
};

vi.mock("./db/admin.users.js", () => ({
  getUserByOpenId: vi.fn(async (openId: string) => {
    return mockUsers[openId] || null;
  }),
}));

describe("M35a: Calendar ICS Feed Security Tests", () => {
  const TEST_SECRET = "test-calendar-secret-key-32chars-min!!";
  // 구형 3분할 토큰은 2026-11-30 컷오프 뒤 401 이다. 200 을 기대하는 시험은 컷오프 전 시각으로 고정한다.
  const BEFORE_LEGACY_CUTOFF = new Date("2026-11-29T00:00:00+09:00").getTime();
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
    vi.restoreAllMocks();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  function makeToken(assigneeId: string, expiresAt: number, secret = TEST_SECRET): string {
    const sig = crypto.createHmac("sha256", secret).update(`${assigneeId}:${expiresAt}`).digest("hex");
    return `${assigneeId}.${expiresAt}.${sig}`;
  }

  function makeTokenV2(subject: string, expiresAt: number, sv: number, secret = TEST_SECRET): string {
    const subjectB64 = Buffer.from(subject, "utf8").toString("base64url");
    const sig = crypto.createHmac("sha256", secret).update(`${subjectB64}:${expiresAt}:${sv}`).digest("hex");
    return `${subjectB64}.${expiresAt}.${sv}.${sig}`;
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
    vi.spyOn(Date, "now").mockReturnValue(BEFORE_LEGACY_CUTOFF);
    const validToken = makeToken("agent-kim", Date.now() + 3600 * 1000);
    const res = await fetch(`${baseUrl}/api/calendar.ics?token=${validToken}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/calendar");

    const text = await res.text();
    expect(text).toContain("홍길동");
    expect(text).toContain("010-****-5678");
    expect(text).not.toContain("01012345678");
    expect(text).toContain("서울특별시 강남구");
    expect(text).not.toContain("역삼동 123-45");

    expect(text).not.toContain("박철수");
    expect(text).not.toContain("agent-park");
  });

  it("returns Cache-Control no-store and Referrer-Policy no-referrer headers on successful response", async () => {
    vi.spyOn(Date, "now").mockReturnValue(BEFORE_LEGACY_CUTOFF);
    const validToken = makeToken("agent-kim", Date.now() + 3600 * 1000);
    const res = await fetch(`${baseUrl}/api/calendar.ics?token=${validToken}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("returns all appointments when requested with 'all' token", async () => {
    vi.spyOn(Date, "now").mockReturnValue(BEFORE_LEGACY_CUTOFF);
    const allToken = makeToken("all", Date.now() + 3600 * 1000);
    const res = await fetch(`${baseUrl}/api/calendar.ics?token=${allToken}`);
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain("홍길동");
    expect(text).toContain("박철수");
  });

  // --- PL-W1B 항목 5 신규 시험 케이스 ---

  it("신형 4분할 토큰 정상 요청 시 200 성공", async () => {
    const v2Token = makeTokenV2("agent-kim", Date.now() + 3600 * 1000, 1);
    const res = await fetch(`${baseUrl}/api/calendar.ics?token=${v2Token}`);
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain("홍길동");
  });

  it("신형 4분할 토큰: sv 불일치(강제 로그아웃/버전 변경) 시 401 거부", async () => {
    // DB상 sessionVersion은 1인데 토큰은 sv: 2
    const v2Token = makeTokenV2("agent-kim", Date.now() + 3600 * 1000, 2);
    const res = await fetch(`${baseUrl}/api/calendar.ics?token=${v2Token}`);
    expect(res.status).toBe(401);
  });

  it("신형 4분할 토큰: 사용자 퇴사(resigned/revoked) 또는 존재하지 않음 시 401 거부", async () => {
    const resignedToken = makeTokenV2("resigned-user", Date.now() + 3600 * 1000, 1);
    const resResigned = await fetch(`${baseUrl}/api/calendar.ics?token=${resignedToken}`);
    expect(resResigned.status).toBe(401);

    const revokedToken = makeTokenV2("revoked-user", Date.now() + 3600 * 1000, 1);
    const resRevoked = await fetch(`${baseUrl}/api/calendar.ics?token=${revokedToken}`);
    expect(resRevoked.status).toBe(401);

    const notFoundToken = makeTokenV2("unknown-agent", Date.now() + 3600 * 1000, 1);
    const resNotFound = await fetch(`${baseUrl}/api/calendar.ics?token=${notFoundToken}`);
    expect(resNotFound.status).toBe(401);
  });

  it("신형 4분할 토큰: sig 변조 시 401 거부", async () => {
    const valid = makeTokenV2("agent-kim", Date.now() + 3600 * 1000, 1);
    const parts = valid.split(".");
    parts[3] = "bad" + parts[3].slice(3);
    const tampered = parts.join(".");
    const res = await fetch(`${baseUrl}/api/calendar.ics?token=${tampered}`);
    expect(res.status).toBe(401);
  });

  it("신형 4분할 토큰: 전체 피드(all~) 발급자가 president/super_admin이 아니면 401 거부", async () => {
    // 발급자가 manager인 경우
    const mgrAllToken = makeTokenV2("all~manager-1", Date.now() + 3600 * 1000, 1);
    const resMgr = await fetch(`${baseUrl}/api/calendar.ics?token=${mgrAllToken}`);
    expect(resMgr.status).toBe(401);

    // 발급자가 president인 경우 200 통과 및 전체 일정 포함
    const presAllToken = makeTokenV2("all~pres-1", Date.now() + 3600 * 1000, 1);
    const resPres = await fetch(`${baseUrl}/api/calendar.ics?token=${presAllToken}`);
    expect(resPres.status).toBe(200);
    const text = await resPres.text();
    expect(text).toContain("홍길동");
    expect(text).toContain("박철수");
  });

  it("구형 3분할 토큰: 고정 컷오프(2026-11-30) 전에는 200, 컷오프 후에는 401 거부", async () => {
    const legacyToken = makeToken("agent-kim", Date.now() + 3600 * 1000);

    // 컷오프 전 (2026-11-29 로 고정) -> 200
    vi.spyOn(Date, "now").mockReturnValue(BEFORE_LEGACY_CUTOFF);
    const resBefore = await fetch(`${baseUrl}/api/calendar.ics?token=${legacyToken}`);
    expect(resBefore.status).toBe(200);

    // 컷오프 후 (2026-12-01) -> Date.now mock
    const afterCutoff = new Date("2026-12-01T00:00:00+09:00").getTime();
    const dateSpy = vi.spyOn(Date, "now").mockReturnValue(afterCutoff);
    try {
      const resAfter = await fetch(`${baseUrl}/api/calendar.ics?token=${legacyToken}`);
      expect(resAfter.status).toBe(401);
    } finally {
      dateSpy.mockRestore();
    }
  });

  it("점(.)이 포함된 openId(agent.kim) 및 all~pres.ident 피드 정상 조회 (왕복 검증)", async () => {
    const dotAgentToken = makeTokenV2("agent.kim", Date.now() + 3600 * 1000, 1);
    const resAgent = await fetch(`${baseUrl}/api/calendar.ics?token=${dotAgentToken}`);
    expect(resAgent.status).toBe(200);
    const agentText = await resAgent.text();
    expect(agentText).toContain("점고객");

    const dotPresToken = makeTokenV2("all~pres.ident", Date.now() + 3600 * 1000, 1);
    const resPres = await fetch(`${baseUrl}/api/calendar.ics?token=${dotPresToken}`);
    expect(resPres.status).toBe(200);
    const presText = await resPres.text();
    expect(presText).toContain("점고객");
    expect(presText).toContain("홍길동");
  });

  it("이름에 특수문자(홍\r\n길동;,\\)가 포함될 때 RFC 5545 이스케이프 검증", async () => {
    const escToken = makeTokenV2("agent-esc", Date.now() + 3600 * 1000, 1);
    const res = await fetch(`${baseUrl}/api/calendar.ics?token=${escToken}`);
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain("SUMMARY:[코웨이 설치] 홍\\n길동\\;\\,\\\\ 고객님");
    expect(text).toContain("DESCRIPTION:고객: 홍\\n길동\\;\\,\\\\\\n연락처: 010-****-6666\\n주소: 서울특별시 서초구\\n담당: 상담\\n사\\;\\,\\\\");
  });
});
