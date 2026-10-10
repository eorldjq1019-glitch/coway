import crypto from "node:crypto";
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { createOperatorNotification } from "./admin.notifications.js";
import { captureServerError } from "../_core/monitoring.js";
import { maskEmail } from "../../shared/pii.js";
import { maskTokenPath } from "../../shared/tokenPath.js";

export interface ClientErrorRecord {
  id: string;
  message: string;
  stack?: string | null;
  url: string;
  userAgent: string;
  viewport?: string | null;
  buildId: string;
  sessionId: string;
  ipHash: string;
  count: number;
  createdAt: Date;
  lastSeenAt: Date;
  lastNotifiedAt?: Date | null;
}

export interface SaveClientErrorInput {
  message: string;
  stack?: string | null;
  url?: string | null;
  userAgent?: string | null;
  viewport?: string | null;
  buildId?: string | null;
  sessionId?: string | null;
  ipHash: string;
}

export function maskErrorPii(text?: string | null): string {
  if (!text || typeof text !== "string") return "";
  return maskTokenPath(text)
    .replace(/(?<!\d)(\d{6})[-–.\s]?[0-9]\d{6}(?!\d)/g, "$1-*******")
    .replace(/(?:(\+82[- ]?)?0?(1[016789]))[- ]?(\d{3,4})[- ]?(\d{4})/g, (_m, p1, p2, _p3, p4) => `${p1 ? `${p1}${p2}` : `0${p2}`}-****-${p4}`)
    .replace(/(?<!\d)(\+82[-. ]?\d{1,2})[-. )]?(\d{3,4})[-. ]?(\d{4})(?!\d)/g, "$1-****-$3")
    .replace(/(?<!\d)(0\d{1,2})[-. )]?(\d{3,4})[-. ]?(\d{4})(?!\d)/g, "$1-****-$3")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, (match) => maskEmail(match));
}

export function computeErrorDocId(message: string, stack?: string | null, buildId?: string | null): string {
  const stackPrefix = (stack || "").slice(0, 200);
  return crypto.createHash("sha1").update(`${message}|${stackPrefix}|${buildId || ""}`).digest("hex");
}

export async function saveClientError(input: SaveClientErrorInput): Promise<{ id: string; count: number }> {
  const cleanMessage = maskErrorPii(input.message).slice(0, 2048);
  const cleanStack = input.stack ? maskErrorPii(input.stack).slice(0, 8192) : null;
  const cleanUrl = input.url ? maskErrorPii(input.url).slice(0, 1000) : "/";
  const cleanUa = input.userAgent ? maskErrorPii(input.userAgent).slice(0, 1000) : "unknown";

  const docId = computeErrorDocId(input.message, input.stack, input.buildId);
  const docRef = firestore.collection("clientErrors").doc(docId);
  const now = new Date();
  const nowTs = Timestamp.fromDate(now);

  let newCount = 1;
  let createdAt = now;
  let lastNotifiedAt: Date | null = null;

  try {
    const snap = await docRef.get();
    if (snap.exists) {
      const data = snap.data();
      newCount = (typeof data?.count === "number" ? data.count : 1) + 1;
      createdAt = data?.createdAt?.toDate ? data.createdAt.toDate() : now;
      lastNotifiedAt = data?.lastNotifiedAt?.toDate ? data.lastNotifiedAt.toDate() : null;

      await docRef.update({
        count: FieldValue.increment(1),
        lastSeenAt: nowTs,
        url: cleanUrl,
        userAgent: cleanUa,
        viewport: input.viewport || null,
        sessionId: input.sessionId || null,
        ipHash: input.ipHash,
      });
    } else {
      await docRef.set({
        message: cleanMessage,
        stack: cleanStack,
        url: cleanUrl,
        userAgent: cleanUa,
        viewport: input.viewport || null,
        buildId: input.buildId || "unknown",
        sessionId: input.sessionId || null,
        ipHash: input.ipHash,
        count: 1,
        createdAt: nowTs,
        lastSeenAt: nowTs,
      });
    }

    // 4. 운영자 알림: 1시간 안에 같은 문서 count가 20 이상이면 1일 1회 알림
    const diffHours = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60);
    const notifiedRecently = lastNotifiedAt && (now.getTime() - lastNotifiedAt.getTime()) < 24 * 60 * 60 * 1000;
    if (newCount >= 20 && diffHours <= 1 && !notifiedRecently) {
      await createOperatorNotification({
        recipientId: "admin",
        type: "client_error_threshold",
        title: "클라이언트 오류 급증 감지",
        message: `오류 "${input.message.slice(0, 60)}"이(가) 1시간 내 ${newCount}건 발생했습니다.`,
        entityType: "client_error",
        entityId: docId,
      }).catch((e) => captureServerError(e, { stage: "clientErrors.operatorNotification" }));
      await docRef.update({ lastNotifiedAt: nowTs }).catch((err) => captureServerError(err, { stage: "clientErrors.lastNotifiedAt" }));
    }
  } catch (err) {
    captureServerError(err, { stage: "clientErrors.save" });
    throw err;
  }

  return { id: docId, count: newCount };
}

export async function purgeClientErrors(): Promise<number> {
  const cutoff = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
  let totalDeleted = 0;
  for (let round = 0; round < 20; round++) {
    const snap = await firestore
      .collection("clientErrors")
      .where("createdAt", "<", Timestamp.fromDate(cutoff))
      .limit(500)
      .get();
    if (!snap || !snap.docs || snap.docs.length === 0) break;
    const batch = firestore.batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    totalDeleted += snap.docs.length;
    if (snap.docs.length < 500) break;
  }
  return totalDeleted;
}

export async function getClientErrorsSummary(): Promise<{
  totalCount24h: number;
  topErrors: Array<{ id: string; message: string; count: number; lastSeenAt: string; url: string; buildId: string; userAgent: string }>;
  deviceDistribution: { desktop: number; mobile: number; tablet: number };
  scaleStatus?: {
    monthKey: string;
    monthErrors: number;
    monthVisitors: number;
    errorLimit: number;
    visitorLimit: number;
    lastNotifiedAt: string | null;
  };
}> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const snap = await firestore.collection("clientErrors").limit(100).get();

  let totalCount24h = 0;
  const devices = { desktop: 0, mobile: 0, tablet: 0 };
  const allRecords: Array<{ id: string; message: string; count: number; lastSeenAt: string; url: string; buildId: string; userAgent: string; lastSeenTs: number }> = [];

  for (const doc of snap.docs) {
    const d = doc.data();
    const lastSeen = d.lastSeenAt?.toDate ? d.lastSeenAt.toDate() : new Date();
    const count = typeof d.count === "number" ? d.count : 1;
    if (lastSeen >= since) {
      totalCount24h += count;
    }

    const ua = (d.userAgent || "").toLowerCase();
    if (/tablet|ipad/i.test(ua)) devices.tablet += count;
    else if (/mobile|android|iphone/i.test(ua)) devices.mobile += count;
    else devices.desktop += count;

    allRecords.push({
      id: doc.id,
      message: d.message || "Unknown error",
      count,
      lastSeenAt: lastSeen.toISOString(),
      lastSeenTs: lastSeen.getTime(),
      url: d.url || "/",
      buildId: d.buildId || "unknown",
      userAgent: d.userAgent || "unknown",
    });
  }

  allRecords.sort((a, b) => b.count - a.count);
  const topErrors = allRecords.slice(0, 10).map(({ lastSeenTs: _ignored, ...r }) => r);

  let scaleStatus: { monthKey: string; monthErrors: number; monthVisitors: number; errorLimit: number; visitorLimit: number; lastNotifiedAt: string | null } | undefined;
  try {
    const { getScaleStatus } = await import("./scaleThresholds.js");
    scaleStatus = await getScaleStatus();
  } catch (err) {
    captureServerError(err, { stage: "clientErrors.getScaleStatus" });
  }

  return { totalCount24h, topErrors, deviceDistribution: devices, scaleStatus };
}
