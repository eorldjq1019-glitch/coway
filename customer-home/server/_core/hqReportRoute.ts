import type { Request, Response } from "express";
import { captureServerError } from "./monitoring.js";

export async function handleHqReportDownload(req: Request, res: Response): Promise<void> {
  let u: any;
  try {
    const { sdk } = await import("./sdk.js");
    u = await sdk.authenticateRequest(req);
  } catch (err: unknown) {
    res.status(401).json({ error: "UNAUTHORIZED", message: "세션이 필요합니다." });
    return;
  }

  if (!u || (u.role !== "president" && u.role !== "super_admin")) {
    res.status(403).json({ error: "FORBIDDEN", message: "대표/총괄 관리자만 접근 가능합니다." });
    return;
  }

  if (u.mfaVerified !== true) {
    res.status(403).json({ error: "FORBIDDEN", message: "MFA 인증이 필요합니다." });
    return;
  }

  const { consumeToken, hqReportTokens } = await import("../routers/hqReportExport.js");
  const token = req.params?.token ?? "";
  const peek = hqReportTokens.get(token);
  if (peek?.issuerOpenId && peek.issuerOpenId !== u.openId) {
    res.status(403).json({ error: "FORBIDDEN", message: "발급자만 다운로드할 수 있습니다." });
    return;
  }

  const data = await consumeToken(token);
  if (!data) {
    res.status(404).json({ error: "NOT_FOUND", message: "유효하지 않거나 이미 사용된 1회용 토큰입니다." });
    return;
  }

  if (data.issuerOpenId && data.issuerOpenId !== u.openId) {
    res.status(403).json({ error: "FORBIDDEN", message: "발급자만 다운로드할 수 있습니다." });
    return;
  }

  const { createAuditLog } = await import("../db/admin.users.js");
  await createAuditLog({
    action: "intake.hq_report_download",
    actorId: u.openId ?? u.id ?? "president",
    actorEmail: u.email ?? null,
    entityType: "hq_report",
    entityId: token.slice(0, 8),
    afterJson: { tokenPrefix: token.slice(0, 8), filename: data.filename },
  }).catch(async (err: unknown) => {
    await captureServerError(err, { stage: "hq_report.download.audit" });
  });

  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(data.filename)}"`);
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

  if (data.buffer) {
    res.send(data.buffer);
  } else if (data.stream && typeof data.stream.pipe === "function") {
    data.stream.pipe(res);
  } else {
    res.status(404).json({ error: "NOT_FOUND", message: "파일 내용이 없습니다." });
  }
}
