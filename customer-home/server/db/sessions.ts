import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { THIRTY_DAYS_MS } from "../../shared/const.js";

export type SessionDoc = {
  id: string;
  ua: string;
  ip?: string | null;
  createdAt: Date;
  lastActiveAt: Date;
  revoked: boolean;
};

export async function createSessionDoc(uid: string, sid: string, ua?: string | null, ip?: string | null): Promise<void> {
  const now = new Date();
  await firestore
    .collection("users")
    .doc(uid)
    .collection("sessions")
    .doc(sid)
    .set({
      id: sid,
      ua: ua || "웹 브라우저",
      ip: ip || null,
      createdAt: Timestamp.fromDate(now),
      lastActiveAt: Timestamp.fromDate(now),
      revoked: false,
    });
}

export async function touchSessionDoc(uid: string, sid: string): Promise<void> {
  await firestore
    .collection("users")
    .doc(uid)
    .collection("sessions")
    .doc(sid)
    .set({ lastActiveAt: Timestamp.fromDate(new Date()) }, { merge: true });
}

export async function isSessionValid(uid: string, sid: string): Promise<boolean> {
  const snap = await firestore
    .collection("users")
    .doc(uid)
    .collection("sessions")
    .doc(sid)
    .get();
  if (!snap.exists) return false;
  const data = snap.data();
  return data?.revoked !== true;
}

export async function revokeSessionDoc(uid: string, sid: string): Promise<void> {
  await firestore
    .collection("users")
    .doc(uid)
    .collection("sessions")
    .doc(sid)
    .set({ revoked: true, revokedAt: Timestamp.fromDate(new Date()) }, { merge: true });
}

export async function listSessionsOfUser(uid: string): Promise<SessionDoc[]> {
  const snap = await firestore
    .collection("users")
    .doc(uid)
    .collection("sessions")
    .orderBy("createdAt", "desc")
    .limit(20)
    .get();

  const cutoff = Date.now() - THIRTY_DAYS_MS;

  return snap.docs
    .map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        ua: (d.ua as string) || "웹 브라우저",
        ip: (d.ip as string) || null,
        createdAt: d.createdAt instanceof Timestamp ? d.createdAt.toDate() : new Date(d.createdAt || Date.now()),
        lastActiveAt: d.lastActiveAt instanceof Timestamp ? d.lastActiveAt.toDate() : new Date(d.lastActiveAt || Date.now()),
        revoked: d.revoked === true,
      };
    })
    .filter((s) => s.createdAt.getTime() >= cutoff);
}
