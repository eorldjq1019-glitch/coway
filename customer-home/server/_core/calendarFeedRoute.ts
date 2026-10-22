import type { Express, Request, Response } from "express";
import crypto from "crypto";
import { ENV, getProcessEnv } from "./env.js";
import { generateIcsFeed } from "../db/appointments.js";
import { getUserByOpenId } from "../db/admin.users.js";

// Legacy 3-part calendar token cutoff: 2026-11-30T00:00:00+09:00
export const LEGACY_CALENDAR_TOKEN_CUTOFF = new Date("2026-11-30T00:00:00+09:00").getTime();

export function registerCalendarFeedRoute(app: Express): void {
  app.get("/api/calendar.ics", async (req: Request, res: Response) => {
    const token = typeof req.query.token === "string" ? req.query.token : undefined;
    const secret = getProcessEnv().CALENDAR_FEED_SECRET || ENV.calendarFeedSecret;
    if (!token || !secret) {
      return res.status(401).send("Unauthorized: valid signed token required");
    }

    const parts = token.split(".");
    let assigneeFilter = "";

    if (parts.length === 4) {
      const [subjectB64, expiresAtStr, svStr, sig] = parts;
      const expiresAt = Number(expiresAtStr);
      if (!expiresAt || isNaN(expiresAt) || Date.now() > expiresAt) {
        return res.status(401).send("Unauthorized: token expired or invalid");
      }

      const expectedSig = crypto
        .createHmac("sha256", secret)
        .update(`${subjectB64}:${expiresAtStr}:${svStr}`)
        .digest("hex");

      try {
        const a = Buffer.from(sig, "hex");
        const b = Buffer.from(expectedSig, "hex");
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
          return res.status(401).send("Unauthorized: token signature mismatch");
        }
      } catch {
        return res.status(401).send("Unauthorized: signature check failed");
      }

      const sv = Number(svStr);
      if (isNaN(sv)) {
        return res.status(401).send("Unauthorized: invalid sv");
      }

      const subject = Buffer.from(subjectB64, "base64url").toString("utf8");

      if (subject.startsWith("all~")) {
        const issuerOpenId = subject.slice(4);
        const issuer = await getUserByOpenId(issuerOpenId);
        if (!issuer) {
          return res.status(401).send("Unauthorized: user not found");
        }
        if (issuer.role === "resigned" || (issuer as any).role === "revoked" || issuer.workStatus === "resigned") {
          return res.status(401).send("Unauthorized: user resigned or revoked");
        }
        if (issuer.role !== "president" && issuer.role !== "super_admin") {
          return res.status(401).send("Unauthorized: issuer must be president or super_admin");
        }
        if ((issuer.sessionVersion ?? 1) !== sv) {
          return res.status(401).send("Unauthorized: sessionVersion mismatch");
        }
        assigneeFilter = "";
      } else {
        const user = await getUserByOpenId(subject);
        if (!user) {
          return res.status(401).send("Unauthorized: user not found");
        }
        if (user.role === "resigned" || (user as any).role === "revoked" || user.workStatus === "resigned") {
          return res.status(401).send("Unauthorized: user resigned or revoked");
        }
        if ((user.sessionVersion ?? 1) !== sv) {
          return res.status(401).send("Unauthorized: sessionVersion mismatch");
        }
        assigneeFilter = subject;
      }
    } else if (parts.length === 3) {
      if (Date.now() > LEGACY_CALENDAR_TOKEN_CUTOFF) {
        return res.status(401).send("Unauthorized: legacy token expired after cutoff");
      }

      const [assigneeId, expiresAtStr, sig] = parts;
      const expiresAt = Number(expiresAtStr);
      if (!expiresAt || isNaN(expiresAt) || Date.now() > expiresAt) {
        return res.status(401).send("Unauthorized: token expired or invalid");
      }

      const expectedSig = crypto
        .createHmac("sha256", secret)
        .update(`${assigneeId}:${expiresAtStr}`)
        .digest("hex");

      try {
        const a = Buffer.from(sig, "hex");
        const b = Buffer.from(expectedSig, "hex");
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
          return res.status(401).send("Unauthorized: token signature mismatch");
        }
      } catch {
        return res.status(401).send("Unauthorized: signature check failed");
      }

      assigneeFilter = assigneeId === "all" ? "" : assigneeId;
    } else {
      return res.status(401).send("Unauthorized: invalid token format");
    }

    let ics: string;
    try {
      ics = await generateIcsFeed(assigneeFilter);
    } catch {
      return res.status(500).send("Calendar feed unavailable");
    }

    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="appointments.ics"');
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("Referrer-Policy", "no-referrer").send(ics);
  });
}
