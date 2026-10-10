export const TARGET_REVOKE_FIELDS = [
  "portalToken",
  "confirmationToken",
  "completionToken",
  "customerToken",
  "newPortalToken",
  "portalUrl",
] as const;

export interface ConsultationRevokePlan {
  fieldsToDelete: string[];
  skip: boolean;
}

export function planConsultationLinkRevoke(data: Record<string, any>): ConsultationRevokePlan {
  if (!data || typeof data !== "object") {
    return { fieldsToDelete: [], skip: true };
  }
  const fieldsToDelete: string[] = [];
  for (const field of TARGET_REVOKE_FIELDS) {
    const val = data[field];
    if (typeof val === "string" && !val.startsWith("enc:v1:")) {
      fieldsToDelete.push(field);
    }
  }
  return {
    fieldsToDelete,
    skip: fieldsToDelete.length === 0,
  };
}

export interface PartnerTokenRevokePlan {
  update: Record<string, any> | null;
  skip: boolean;
}

export function planPartnerTokenRevoke(data: Record<string, any>, now: string): PartnerTokenRevokePlan {
  if (!data || typeof data !== "object") {
    return { update: null, skip: true };
  }
  if (data.revokedAt) {
    return { update: null, skip: true };
  }
  return {
    update: { revokedAt: now },
    skip: false,
  };
}

export interface RevokeArgsOptions {
  mode: "dry-run" | "apply";
  target: "consultations" | "partnerTokens" | "all";
  limit?: number;
  page?: number;
  project?: string;
  help?: boolean;
}

export function parseRevokeArgs(argv: string[]): RevokeArgsOptions {
  const args = argv.slice(2);
  let mode: "dry-run" | "apply" = "dry-run";
  let target: "consultations" | "partnerTokens" | "all" | undefined = undefined;
  let limit: number | undefined = undefined;
  let page: number | undefined = undefined;
  let project: string | undefined = undefined;
  let help = false;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--apply") {
      mode = "apply";
    } else if (arg === "--target") {
      const val = args[i + 1];
      if (!val || val.startsWith("-")) {
        throw new Error("--target requires a value (consultations, partnerTokens, all)");
      }
      if (val !== "consultations" && val !== "partnerTokens" && val !== "all") {
        throw new Error(`Invalid --target value: ${val}`);
      }
      target = val;
      i++;
    } else if (arg.startsWith("--target=")) {
      const val = arg.split("=")[1];
      if (val !== "consultations" && val !== "partnerTokens" && val !== "all") {
        throw new Error(`Invalid --target value: ${val}`);
      }
      target = val;
    } else if (arg === "--limit") {
      const val = parseInt(args[i + 1], 10);
      if (isNaN(val) || val <= 0) {
        throw new Error("--limit must be a positive integer");
      }
      limit = val;
      i++;
    } else if (arg.startsWith("--limit=")) {
      const val = parseInt(arg.split("=")[1], 10);
      if (isNaN(val) || val <= 0) {
        throw new Error("--limit must be a positive integer");
      }
      limit = val;
    } else if (arg === "--page") {
      const val = parseInt(args[i + 1], 10);
      if (isNaN(val) || val <= 0) {
        throw new Error("--page must be a positive integer");
      }
      page = val;
      i++;
    } else if (arg === "--project") {
      const val = args[i + 1];
      if (!val || val.startsWith("-")) {
        throw new Error("--project requires a value");
      }
      project = val;
      i++;
    } else if (arg.startsWith("--project=")) {
      project = arg.split("=")[1];
    }
  }

  if (help) {
    return { mode, target: target ?? "all", help: true, limit, page, project };
  }

  if (!target) {
    throw new Error("--target is required (consultations, partnerTokens, all)");
  }

  if (mode === "apply" && (!project || project.trim() === "")) {
    throw new Error("--apply requires --project <id>");
  }

  return { mode, target, limit, page, project, help: false };
}

export interface RevokeSummary {
  errors?: number;
  conflicts?: number;
  remainingAfter?: number;
}

export function decideRevokeExitCode(summary: RevokeSummary, mode: "dry-run" | "apply"): number {
  if (mode === "apply") {
    if ((summary.errors ?? 0) > 0 || (summary.conflicts ?? 0) > 0 || (summary.remainingAfter ?? 0) > 0) {
      return 1;
    }
  }
  return 0;
}
