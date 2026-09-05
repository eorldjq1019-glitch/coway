import type { Express } from "express";
import { handleAgentConsultationPost, handleAgentConfirmPost, handleAgentConfirmGet } from "../routers/agentIntake.js";

export function registerAgentIntakeRoutes(app: Express): void {
  app.post("/api/agent/consultations", handleAgentConsultationPost);
  // agentconfirm rateGuard applied (20/hr per IP, 5/hr token fail per IP)
  app.get("/api/agent/confirm/:token", handleAgentConfirmGet);
  app.post("/api/agent/confirm", handleAgentConfirmPost);
  app.post("/api/agent/confirm/:token", handleAgentConfirmPost);
}
