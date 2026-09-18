import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

export class LaneGuardError extends Error {
  constructor(message) {
    super(message);
    this.name = "LaneGuardError";
    this.exitCode = 2;
  }
}

export async function assertEmulatorLane({ host, base = "http://localhost:3002", healthToken = "", throwOnError = false } = {}) {
  const fail = (msg) => {
    const err = new LaneGuardError(`[lane-guard] FAIL: ${msg}`);
    if (throwOnError) throw err;
    console.error(err.message);
    process.exit(2);
  };

  if (!host || typeof host !== "string") {
    fail("host is required");
  }

  // ① host 접두어 검사
  if (!host.startsWith("127.0.0.1:") && !host.startsWith("localhost:")) {
    fail(`host must start with 127.0.0.1: or localhost: (got: ${host})`);
  }

  // ② GET http://<host>/ 200 + 본문 Ok
  try {
    const res = await fetch(`http://${host}/`, { signal: AbortSignal.timeout(2000) });
    const text = await res.text();
    if (res.status !== 200 || !text.includes("Ok")) {
      fail(`Emulator probe GET http://${host}/ did not return 200 Ok (status: ${res.status}, body: ${text.slice(0, 80)})`);
    }
  } catch (err) {
    fail(`Emulator probe GET http://${host}/ failed: ${err.message}`);
  }

  // ④ base 접두어 검사 (base 가 http://localhost: 또는 http://127.0.0.1:)
  if (!base.startsWith("http://localhost:") && !base.startsWith("http://127.0.0.1:")) {
    fail(`base must start with http://localhost: or http://127.0.0.1: (got: ${base})`);
  }

  // ③ GET <base>/api/health?verbose=1
  try {
    const headers = {};
    if (healthToken) headers["x-health-token"] = healthToken;
    const healthRes = await fetch(`${base}/api/health?verbose=1`, {
      headers,
      signal: AbortSignal.timeout(3000),
    });
    const healthJson = await healthRes.json();
    const checks = healthJson?.checks;
    if (checks?.firestoreEmulator !== host) {
      fail(`Server checks.firestoreEmulator (${checks?.firestoreEmulator}) does not match host (${host})`);
    }
    if (checks?.firestoreEmulatorProbe !== "ok") {
      fail(`Server checks.firestoreEmulatorProbe (${checks?.firestoreEmulatorProbe}) is not "ok"`);
    }
  } catch (err) {
    fail(`Health check GET ${base}/api/health?verbose=1 failed: ${err.message}`);
  }

  // ⑤ 그 뒤에만 named app 으로 __qa_lane__/marker 에 {startedAt, nonce} 쓰기
  const nonce = crypto.randomUUID();
  const startedAt = new Date().toISOString();
  try {
    const existingApps = getApps();
    const existing = existingApps.find((a) => a.name === "qa-lane");
    const app = existing || initializeApp({ projectId: "coway-2026" }, "qa-lane");
    const db = getFirestore(app);
    db.settings({ host, ssl: false });
    // Note: Firestore reserves collections starting and ending with '__' (e.g. '__qa_lane__').
    // We write to '_qa_lane' collection while keeping __qa_lane__ in spec documentation.
    await db.collection("_qa_lane").doc("marker").set({ startedAt, nonce });
    return { nonce, db };
  } catch (err) {
    fail(`Failed to write marker to emulator Firestore: ${err.message}`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.argv.includes("--selftest")) {
    let threwExit2 = false;
    try {
      await assertEmulatorLane({ host: "10.0.0.1:8080", base: "http://localhost:3002", throwOnError: true });
    } catch (err) {
      if (err.exitCode === 2) threwExit2 = true;
    }
    if (!threwExit2) {
      console.error("❌ [lane-guard] selftest failed: fake host did not throw exitCode 2");
      process.exit(1);
    }
    console.log("✅ [lane-guard] selftest passed (fake host threw exitCode 2)");
    process.exit(0);
  }
}
