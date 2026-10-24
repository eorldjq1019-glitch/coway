import crypto from "node:crypto";
import type { Request, Response } from "express";
import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { ENV } from "../_core/env.js";
import { captureServerError } from "../_core/monitoring.js";
import { assertRateLimit } from "../rateLimit.js";
import { consultationDoc } from "../db/collections.js";
import { createAuditLog } from "../db/auditLogs.js";
import {
  PartnerContractData,
  WebhookPayloadSchema,
  typeToStatus,
} from "../../shared/partnerContract.js";

export function verifyPartnerContractRawBody(req: any, _res: any, buf: Buffer): void {
  if (req.url?.startsWith("/api/webhooks/partner-contract")) req.rawBody = Buffer.from(buf);
}

export async function handlePartnerContractWebhook(req: Request, res: Response): Promise<void> {
  if (!ENV.partnerContractWebhookSecret) {
    res.status(503).json({ error: "SERVICE_UNAVAILABLE" });
    return;
  }
  try {
    await assertRateLimit(`partner_contract:${req.ip || "global"}`, { maxRequests: 30, windowMs: 60000 });
  } catch {
    res.status(429).json({ error: "TOO_MANY_REQUESTS" });
    return;
  }

  const rawBody = (req as any).rawBody as Buffer | undefined;
  const sigHeader = req.headers["x-cobil-signature"];
  if (!rawBody || !sigHeader || typeof sigHeader !== "string") {
    res.status(401).json({ error: "UNAUTHORIZED" });
    return;
  }
  const match = /^sha256=([0-9a-fA-F]+)$/.exec(sigHeader.trim());
  if (!match) {
    res.status(401).json({ error: "UNAUTHORIZED" });
    return;
  }
  const providedHex = match[1].toLowerCase();
  const hmacHex = crypto.createHmac("sha256", ENV.partnerContractWebhookSecret).update(rawBody).digest("hex").toLowerCase();
  const sigBuf = Buffer.from(providedHex, "hex"), hmacBuf = Buffer.from(hmacHex, "hex");
  if (sigBuf.length !== hmacBuf.length || !crypto.timingSafeEqual(sigBuf, hmacBuf)) {
    res.status(401).json({ error: "UNAUTHORIZED" });
    return;
  }

  try {
    let bodyData = req.body;
    if (!bodyData || typeof bodyData !== "object") {
      try { bodyData = JSON.parse(rawBody.toString("utf8")); }
      catch { res.status(400).json({ error: "BAD_REQUEST" }); return; }
    }
    const parseResult = WebhookPayloadSchema.safeParse(bodyData);
    if (!parseResult.success) {
      res.status(400).json({ error: "BAD_REQUEST" });
      return;
    }
    const payload = parseResult.data;
    const docRef = consultationDoc(payload.partnerId);
    let isDuplicate = false, notFoundOrNotApproved = false;

    await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      if (!snap.exists || snap.data()?.partnerApprovalStatus !== "approved") {
        notFoundOrNotApproved = true;
        return;
      }
      const data = snap.data() ?? {};
      const current: Partial<PartnerContractData> = (data.contract as Partial<PartnerContractData>) ?? {};
      const eventIds: string[] = Array.isArray(current.eventIds) ? [...current.eventIds] : [];
      if (eventIds.includes(payload.eventId)) {
        isDuplicate = true;
        return;
      }
      eventIds.unshift(payload.eventId);
      if (eventIds.length > 50) eventIds.length = 50;

      const isLateSentWhenSigned = current.status === "signed" && payload.type === "contract.sent";
      const targetStatus = isLateSentWhenSigned ? "signed" : typeToStatus(payload.type);
      const occurredAtIso = new Date(payload.occurredAt).toISOString(), nowIso = new Date().toISOString();
      let sentAt = current.sentAt ?? null;
      if (payload.type === "contract.sent" && !isLateSentWhenSigned) sentAt = occurredAtIso;
      let signedAt = current.signedAt ?? null;
      if (payload.type === "contract.signed") signedAt = occurredAtIso;

      const nextContract: PartnerContractData = {
        status: targetStatus,
        url: payload.url !== undefined ? payload.url : (current.url ?? null),
        sentAt,
        signedAt,
        externalId: payload.externalId !== undefined ? payload.externalId : (current.externalId ?? null),
        version: payload.version !== undefined ? payload.version : (current.version ?? null),
        documentUrl: payload.documentUrl !== undefined ? payload.documentUrl : (current.documentUrl ?? null),
        eventIds,
        updatedAt: nowIso,
        updatedBy: "contract-webhook",
      };
      tx.update(docRef, { contract: nextContract, updatedAt: Timestamp.now() });
    });

    if (notFoundOrNotApproved) { res.status(404).json({ error: "NOT_FOUND" }); return; }
    if (isDuplicate) { res.status(200).json({ ok: true, duplicate: true }); return; }

    await createAuditLog({
      actorId: "contract-webhook",
      actorEmail: null,
      action: "partner.contract_update",
      entityType: "consultation",
      entityId: payload.partnerId,
      beforeJson: null,
      afterJson: JSON.stringify({
        eventId: payload.eventId,
        type: payload.type,
        externalId: payload.externalId ?? null,
        occurredAt: payload.occurredAt,
        version: payload.version ?? null,
      }),
    }).catch((err) => { console.warn("createAuditLog error in partner contract webhook:", err); });

    res.status(200).json({ ok: true });
  } catch (err) {
    await captureServerError(err, { stage: "partnerContractWebhook" });
    res.status(500).json({ error: "INTERNAL" });
  }
}
