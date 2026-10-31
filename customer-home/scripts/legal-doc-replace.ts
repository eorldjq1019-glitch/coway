import dotenv from "dotenv";
import { Timestamp } from "firebase-admin/firestore";

dotenv.config();
dotenv.config({ path: ".env.local" });

export const TARGET_PHRASES = [
  "코웨이 더좋은 공식대리점",
  "코웨이 더좋은 공식 대리점",
  "코웨이더좋은 공식대리점",
  "더좋은 공식대리점",
] as const;
export const REPLACEMENT = "장팀장렌탈";

export interface ReplacementDiff {
  path: string;
  count: number;
  contexts: string[];
}
export interface IsolatedWordReport {
  path: string;
  isolatedOfficial: number;
  isolatedAgency: number;
}

export function extractContexts(text: string, phrase: string): string[] {
  const contexts: string[] = [];
  let idx = 0;
  while ((idx = text.indexOf(phrase, idx)) !== -1) {
    const start = Math.max(0, idx - 20);
    const end = Math.min(text.length, idx + phrase.length + 20);
    contexts.push(text.slice(start, end));
    idx += phrase.length;
  }
  return contexts;
}

export function replacePhrases(text: string): { newText: string; totalReplaced: number; contexts: string[] } {
  let current = text;
  let totalReplaced = 0;
  const allContexts: string[] = [];
  for (const phrase of TARGET_PHRASES) {
    if (current.includes(phrase)) {
      allContexts.push(...extractContexts(current, phrase));
      const parts = current.split(phrase);
      totalReplaced += parts.length - 1;
      current = parts.join(REPLACEMENT);
    }
  }
  return { newText: current, totalReplaced, contexts: allContexts };
}

export function findIsolatedWords(text: string): { official: number; agency: number } {
  const o = text.match(/공식/g);
  const a = text.match(/대리점/g);
  return { official: o ? o.length : 0, agency: a ? a.length : 0 };
}

export function processFieldsRecursively(
  obj: any,
  currentPath: string = "",
  diffs: ReplacementDiff[],
  isolated: IsolatedWordReport[]
): { updatedObj: any; hasChanged: boolean } {
  if (typeof obj === "string") {
    const { newText, totalReplaced, contexts } = replacePhrases(obj);
    if (totalReplaced > 0) diffs.push({ path: currentPath, count: totalReplaced, contexts });
    const iso = findIsolatedWords(newText);
    if (iso.official > 0 || iso.agency > 0) {
      isolated.push({ path: currentPath, isolatedOfficial: iso.official, isolatedAgency: iso.agency });
    }
    return { updatedObj: newText, hasChanged: totalReplaced > 0 };
  }
  if (Array.isArray(obj)) {
    let changed = false;
    const newArr = obj.map((item, idx) => {
      const sub = processFieldsRecursively(item, `${currentPath}[${idx}]`, diffs, isolated);
      if (sub.hasChanged) changed = true;
      return sub.updatedObj;
    });
    return { updatedObj: newArr, hasChanged: changed };
  }
  if (obj !== null && typeof obj === "object" && !(obj instanceof Date) && !(obj instanceof Timestamp)) {
    let changed = false;
    const newObj: Record<string, any> = {};
    for (const key of Object.keys(obj)) {
      if (key === "_backup_20261031") {
        newObj[key] = obj[key];
        continue;
      }
      const fieldPath = currentPath ? `${currentPath}.${key}` : key;
      const sub = processFieldsRecursively(obj[key], fieldPath, diffs, isolated);
      if (sub.hasChanged) changed = true;
      newObj[key] = sub.updatedObj;
    }
    return { updatedObj: newObj, hasChanged: changed };
  }
  return { updatedObj: obj, hasChanged: false };
}

export function loadCredentials(): { sa: Record<string, unknown>; projectId: string } {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) {
    console.error("자격증명 없음: FIREBASE_SERVICE_ACCOUNT_JSON 환경변수가 필요합니다.");
    process.exit(2);
  }
  let sa: Record<string, unknown> = {};
  try {
    sa = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    try {
      sa = JSON.parse(Buffer.from(raw, "base64").toString("utf8")) as Record<string, unknown>;
    } catch {
      console.error("자격증명 없음: FIREBASE_SERVICE_ACCOUNT_JSON 을 JSON 으로 읽지 못했습니다(값은 출력하지 않습니다).");
      process.exit(2);
    }
  }
  if (!sa.client_email || !sa.private_key) {
    console.error("자격증명 없음: client_email 또는 private_key 누락");
    process.exit(2);
  }
  const projectId = (typeof sa.project_id === "string" ? sa.project_id : "") || process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || "";
  if (!projectId) {
    console.error("자격증명 없음: project_id 확인 불가");
    process.exit(2);
  }
  return { sa, projectId };
}

export async function runLegalDocReplace(options: { apply?: boolean; project?: string }, customDb?: any) {
  const { apply = false, project: cliProjectId } = options;
  if (apply) {
    if (!cliProjectId) {
      console.error("Error: --apply requires --project <id>");
      process.exit(2);
    }
    const { projectId: saProjectId } = loadCredentials();
    if (cliProjectId !== saProjectId) {
      console.error(`Error: --project (${cliProjectId}) does not match service account project_id (${saProjectId})`);
      process.exit(2);
    }
  }

  let db = customDb;
  if (!db) {
    const { firestore } = await import("../server/_core/firestore.js");
    db = firestore;
  }

  const targetDocIds = ["privacy_policy", "terms_of_service"] as const;
  const results: Array<{ docId: string; diffs: ReplacementDiff[]; isolated: IsolatedWordReport[]; applied: boolean }> = [];

  for (const docId of targetDocIds) {
    const docRef = db.collection("legal_docs").doc(docId);
    const snap = await docRef.get();
    if (!snap?.exists) {
      console.warn(`[WARN] legal_docs/${docId} document does not exist`);
      continue;
    }
    const data = snap.data() || {};
    const diffs: ReplacementDiff[] = [];
    const isolated: IsolatedWordReport[] = [];
    const { updatedObj, hasChanged } = processFieldsRecursively(data, "", diffs, isolated);

    if (hasChanged && apply) {
      const updatePayload: Record<string, any> = { ...updatedObj, updatedAt: new Date().toISOString() };
      if (!data._backup_20261031) updatePayload._backup_20261031 = data;
      await docRef.update(updatePayload);
    }
    results.push({ docId, diffs, isolated, applied: apply && hasChanged });
  }

  console.log(`\n=== Legal Doc Replace Summary (${apply ? "APPLY" : "DRY-RUN: 0 writes"}) ===`);
  for (const res of results) {
    console.log(`Document: legal_docs/${res.docId}`);
    for (const d of res.diffs) {
      console.log(`  [Diff] field=${d.path}, count=${d.count}`);
      d.contexts.forEach((c) => console.log(`    Context: "...${c}..."`));
    }
    for (const iso of res.isolated) {
      console.log(`  [Notice] field=${iso.path} has remaining isolated words (공식=${iso.isolatedOfficial}, 대리점=${iso.isolatedAgency})`);
    }
  }
  return results;
}

if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("legal-doc-replace.ts")) {
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const pIdx = args.indexOf("--project");
  const project = pIdx !== -1 ? args[pIdx + 1] : undefined;
  runLegalDocReplace({ apply, project }).catch((err) => {
    console.error("Fatal error:", err);
    process.exit(1);
  });
}
