import type { Express } from "express";
import { handleAgentConsultationPost, handleAgentConfirmPost, handleAgentConfirmGet } from "../routers/agentIntake.js";
import { registerAgentCatalogRoutes } from "../agent/agentCatalogRoutes.js";

const wrap = (fn: (req: any, res: any, next: any) => Promise<unknown>) => (req: any, res: any, next: any) => Promise.resolve(fn(req, res, next)).catch(next);

export function registerAgentIntakeRoutes(app: Express): void {
  app.post("/api/agent/consultations", wrap(handleAgentConsultationPost));
  // agentconfirm rateGuard applied (20/hr per IP, 5/hr token fail per IP)
  app.get("/api/agent/confirm/:token", wrap(handleAgentConfirmGet));
  app.post("/api/agent/confirm", wrap(handleAgentConfirmPost));
  app.post("/api/agent/confirm/:token", wrap(handleAgentConfirmPost));
  if (typeof (app as any).use === "function") {
    registerAgentCatalogRoutes(app);
  }
}
