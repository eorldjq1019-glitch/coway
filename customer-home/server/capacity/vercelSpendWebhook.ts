import crypto from "node:crypto";
import type { Request, Response } from "express";
import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { ENV } from "../_core/env.js";
import { assertRateLimit } from "../rateLimit.js";
import { dispatchCapacityAlert } from "./capacityAlerts.js";
import { getCapacityLimits, evaluateThresholdStatus, type CapacityMetric } from "./capacityMetrics.js";

export function verifyVercelSpendRawBody(req: any, _res: any, buf: Buffer): void {
  if (req.url?.startsWith("/api/webhooks/vercel-spend")) {
    req.rawBody = Buffer.from(buf);
  }
}

export async function handleVercelSpendWebhook(req: Request, res: Response): Promise<void> {
  if (!ENV.vercelSpendWebhookSecret) {
    res.status(503).json({ error: "SERVICE_UNAVAILABLE", message: "VERCEL_SPEND_WEBHOOK_SECRET not configured" });
    return;
  }

  try {
    await assertRateLimit(`vercel_spend:${req.ip || "global"}`, { maxRequests: 30, windowMs: 60000 });
  } catch {
    res.status(429).json({ error: "TOO_MANY_REQUESTS" });
    return;
  }

  const rawBody = (req as any).rawBody as Buffer | undefined;
  const signature = req.headers["x-vercel-signature"];
  if (!rawBody || !signature || typeof signature !== "string") {
    res.status(401).json({ error: "UNAUTHORIZED", message: "Missing raw body or signature" });
    return;
  }

  const hmac = crypto.createHmac("sha1", ENV.vercelSpendWebhookSecret).update(rawBody).digest("hex");
  const sigBuf = Buffer.from(signature, "hex");
  const hmacBuf = Buffer.from(hmac, "hex");
  if (sigBuf.length !== hmacBuf.length || !crypto.timingSafeEqual(sigBuf, hmacBuf)) {
    res.status(401).json({ error: "UNAUTHORIZED", message: "Invalid signature" });
    return;
  }

  let payload = req.body;
  if (!payload || typeof payload !== "object") {
    try { payload = JSON.parse(rawBody.toString("utf8")); } catch {
      res.status(400).json({ error: "BAD_REQUEST", message: "Malformed JSON" });
      return;
    }
  }

  const { budgetAmount = 0, currentSpend = 0, teamId, thresholdPercent } = payload;
  if (ENV.vercelTeamId && (!teamId || ENV.vercelTeamId !== teamId)) {
    res.status(403).json({ error: "FORBIDDEN", message: "Team ID mismatch" });
    return;
  }

  const sha = crypto.createHash("sha256").update(rawBody).digest("hex");
  try {
    await firestore.collection("capacityWebhookSeen").doc(sha).create({ receivedAt: Timestamp.fromDate(new Date()) });
  } catch (err: any) {
    if (err?.code === 6 || String(err?.message || "").includes("ALREADY_EXISTS")) {
      res.status(200).json({ ok: true, duplicate: true });
      return;
    }
    throw err;
  }

  const now = Date.now();
  const spendRef = firestore.collection("systemConfigs").doc("capacity_vercel_spend");

  const txResult = await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(spendRef);
    const prev = snap.exists ? snap.data() : null;

    let billingCycleId = "cycle_1";
    let cycleStartedAt = now;
    let cycleNumber = 1;

    if (prev) {
      const prevSpend = Number(prev.currentSpend ?? 0);
      const prevStarted = Number(prev.cycleStartedAt ?? now);
      const prevCycleNum = Number(prev.cycleNumber ?? 1);
      const daysPassed = (now - prevStarted) / (1000 * 60 * 60 * 24);

      if (Number(currentSpend) < prevSpend / 2 && daysPassed >= 25) {
        cycleNumber = prevCycleNum + 1;
        billingCycleId = `cycle_${cycleNumber}`;
        cycleStartedAt = now;
      } else {
        billingCycleId = prev.billingCycleId || `cycle_${prevCycleNum}`;
        cycleStartedAt = prevStarted;
        cycleNumber = prevCycleNum;
        if (Number(currentSpend) < prevSpend) {
          return { ignored: true, billingCycleId, currentSpend: prevSpend };
        }
      }
    }

    tx.set(spendRef, {
      budgetAmount: Number(budgetAmount),
      currentSpend: Number(currentSpend),
      teamId: teamId || null,
      thresholdPercent: thresholdPercent ?? null,
      billingCycleId,
      cycleStartedAt,
      cycleNumber,
      updatedAt: new Date().toISOString(),
    }, { merge: true });

    return { ignored: false, billingCycleId, currentSpend: Number(currentSpend) };
  });

  if (txResult.ignored) {
    res.status(200).json({ ok: true, ignored: true });
    return;
  }

  const limits = await getCapacityLimits();
  const percent = Number(budgetAmount) > 0 ? Math.round((Number(currentSpend) / Number(budgetAmount)) * 100) : 0;
  const status = evaluateThresholdStatus(percent, limits.warnPercent, limits.criticalPercent);
  const metric: CapacityMetric = {
    key: "vercel_spend",
    used: Number(currentSpend),
    limit: Number(budgetAmount),
    percent,
    unit: "USD",
    source: "vercel_webhook",
    measuredAt: new Date().toISOString(),
    status,
    metadata: { billingCycleId: txResult.billingCycleId },
  };

  if (status === "warn" || status === "critical") {
    await dispatchCapacityAlert(metric, limits, status);
  }

  res.status(200).json({ ok: true, currentSpend, budgetAmount, percent, status });
}
