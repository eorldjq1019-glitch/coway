import { maskTokenPath, maskTokenDeep } from "../../shared/tokenPath.js";

export type TargetStore = "firestore" | "supabase" | "both";

export const FIRESTORE_COLLECTIONS = [
  "analytics_events",
  "clientErrors",
  "cspReports",
  "serverErrors",
  "auditLogs",
] as const;

export type ScrubPlanResult =
  | { change: false }
  | { change: true; update: Record<string, unknown> };

export function planScrub(
  collection: string,
  data: Record<string, any> | null | undefined
): ScrubPlanResult {
  if (!data || typeof data !== "object") {
    return { change: false };
  }

  const update: Record<string, unknown> = {};

  if (collection === "analytics_events" || collection === "analytics") {
    if (typeof data.name === "string") {
      const masked = maskTokenPath(data.name);
      if (masked !== data.name) {
        update.name = masked;
      }
    }
  } else if (collection === "clientErrors") {
    if (typeof data.url === "string") {
      const masked = maskTokenPath(data.url);
      if (masked !== data.url) {
        update.url = masked;
      }
    }
    if (typeof data.message === "string") {
      const masked = maskTokenPath(data.message);
      if (masked !== data.message) {
        update.message = masked;
      }
    }
    if (typeof data.stack === "string") {
      const masked = maskTokenPath(data.stack);
      if (masked !== data.stack) {
        update.stack = masked;
      }
    }
  } else if (collection === "cspReports") {
    if (data.report && typeof data.report === "object") {
      const masked = maskTokenDeep(data.report);
      if (JSON.stringify(masked) !== JSON.stringify(data.report)) {
        update.report = masked;
      }
    }
  } else if (collection === "serverErrors") {
    const ctxPath = data.context?.path ?? data["context.path"];
    if (typeof ctxPath === "string") {
      const masked = maskTokenPath(ctxPath);
      if (masked !== ctxPath) {
        update["context.path"] = masked;
      }
    }
    const lastCtxPath = data.lastContext?.path ?? data["lastContext.path"];
    if (typeof lastCtxPath === "string") {
      const masked = maskTokenPath(lastCtxPath);
      if (masked !== lastCtxPath) {
        update["lastContext.path"] = masked;
      }
    }
    if (typeof data.message === "string") {
      const masked = maskTokenPath(data.message);
      if (masked !== data.message) {
        update.message = masked;
      }
    }
    if (typeof data.stack === "string") {
      const masked = maskTokenPath(data.stack);
      if (masked !== data.stack) {
        update.stack = masked;
      }
    }
    if (typeof data.lastMessage === "string") {
      const masked = maskTokenPath(data.lastMessage);
      if (masked !== data.lastMessage) {
        update.lastMessage = masked;
      }
    }
  } else if (collection === "auditLogs") {
    if (data.action === "partner.approve" && data.afterJson && typeof data.afterJson === "object") {
      if ("portalToken" in data.afterJson) {
        update["afterJson.portalToken"] = "__DELETE__";
      }
      if ("portalUrl" in data.afterJson) {
        update["afterJson.portalUrl"] = "__DELETE__";
      }
      if ("smsText" in data.afterJson) {
        update["afterJson.smsText"] = "__DELETE__";
      }
    }
  }

  if (Object.keys(update).length > 0) {
    return { change: true, update };
  }

  return { change: false };
}

export const USAGE = "사용법: npx tsx scripts/scrub-token-logs.ts [--apply] [--store firestore|supabase|both] [--project <프로젝트ID>] [--collection <이름>|all]";

export interface CliArgs {
  isApply: boolean;
  store: TargetStore;
  project?: string;
  collection: string;
}

export function parseCliArgs(args: string[]): CliArgs {
  let isApply = false;
  let store: TargetStore = "both";
  let project: string | undefined;
  let collection = "all";

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--apply") isApply = true;
    else if (a === "--store" || a.startsWith("--store=")) {
      const v = a.startsWith("--store=") ? a.slice(8) : args[++i];
      if (v === "firestore" || v === "supabase" || v === "both") store = v;
      else { console.error(`[오류] 잘못된 --store: ${v}\n${USAGE}`); process.exit(2); }
    } else if (a === "--project" || a.startsWith("--project=")) {
      project = a.startsWith("--project=") ? a.slice(10) : args[++i];
    } else if (a === "--collection" || a.startsWith("--collection=")) {
      collection = a.startsWith("--collection=") ? a.slice(13) : args[++i];
    } else {
      console.error(`[오류] 알 수 없는 인자: ${a}\n${USAGE}`);
      process.exit(2);
    }
  }

  if (isApply && (store === "firestore" || store === "both") && !project) {
    console.error(`[오류] Firestore --apply 시 --project <프로젝트ID> 필수입니다.\n${USAGE}`);
    process.exit(1);
  }
  return { isApply, store, project, collection };
}

export function loadCredentials(project?: string, env = process.env) {
  const raw = env.FIREBASE_SERVICE_ACCOUNT_JSON || env.FIREBASE_SERVICE_ACCOUNT_KEY;
  let sa: Record<string, unknown> | undefined;
  if (raw) {
    try {
      sa = JSON.parse(raw);
    } catch {
      try {
        sa = JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
      } catch (e) {
        console.error(`자격증명 오류: 서비스계정 파싱 실패 - ${e instanceof Error ? e.message : String(e)}`);
        process.exit(2);
      }
    }
  }
  if (
    !sa ||
    typeof sa.project_id !== "string" ||
    !sa.project_id ||
    typeof sa.client_email !== "string" ||
    !sa.client_email ||
    typeof sa.private_key !== "string" ||
    !sa.private_key
  ) {
    console.error("[오류] 서비스 계정 JSON에 project_id, client_email, private_key가 올바르게 존재해야 합니다.");
    process.exit(2);
  }

  if (project && project !== sa.project_id) {
    console.error(`[오류] --project (${project}) 값이 서비스 계정 project_id (${sa.project_id})와 일치하지 않습니다.`);
    process.exit(2);
  }

  return { sa, projectId: sa.project_id };
}
