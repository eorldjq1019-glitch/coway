import type { Express } from "express";
import { handleAgentConsultationPost, handleAgentConfirmPost, handleAgentConfirmGet } from "../routers/agentIntake.js";

export function registerAgentIntakeRoutes(app: Express): void {
  app.post("/api/agent/consultations", handleAgentConsultationPost);
  app.get("/api/agent/confirm/:token", handleAgentConfirmGet);
  app.post("/api/agent/confirm", handleAgentConfirmPost);
}
