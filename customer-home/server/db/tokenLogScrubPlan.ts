import { maskTokenPath, maskTokenDeep } from "../../shared/tokenPath.js";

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
  } else if (collection === "cspReports") {
    if (data.report && typeof data.report === "object") {
      const masked = maskTokenDeep(data.report);
      if (JSON.stringify(masked) !== JSON.stringify(data.report)) {
        update.report = masked;
      }
    }
  } else if (collection === "serverErrors") {
    if (typeof data.context?.path === "string") {
      const masked = maskTokenPath(data.context.path);
      if (masked !== data.context.path) {
        update["context.path"] = masked;
      }
    }
    if (typeof data.lastContext?.path === "string") {
      const masked = maskTokenPath(data.lastContext.path);
      if (masked !== data.lastContext.path) {
        update["lastContext.path"] = masked;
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
