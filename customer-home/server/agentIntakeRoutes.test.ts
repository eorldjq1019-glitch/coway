import { describe, it, expect, vi } from "vitest";

vi.mock("./routers/agentIntake.js", () => ({
  handleAgentConsultationPost: vi.fn().mockRejectedValue(new Error("boom")),
  handleAgentConfirmPost: vi.fn().mockRejectedValue(new Error("boom")),
  handleAgentConfirmGet: vi.fn().mockRejectedValue(new Error("boom")),
}));

import { registerAgentIntakeRoutes } from "./_core/agentIntakeRoutes.js";

describe("agentIntakeRoutes: async error wrap to next()", () => {
  it("등록된 4개 라우트 모두 비동기 예외 발생 시 next(err)로 전달되고 res는 호출되지 않음", async () => {
    const routes: Array<{ method: string; path: string; handler: Function }> = [];
    const fakeApp: any = {
      get: (path: string, handler: Function) => routes.push({ method: "GET", path, handler }),
      post: (path: string, handler: Function) => routes.push({ method: "POST", path, handler }),
    };

    registerAgentIntakeRoutes(fakeApp);
    expect(routes).toHaveLength(4);

    for (const route of routes) {
      const req: any = {};
      const res: any = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      };
      const next = vi.fn();

      await route.handler(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: "boom" }));
      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
      expect(res.send).not.toHaveBeenCalled();
    }
  });
});
