import { captureServerError } from "./monitoring.js";
import { maskTokenPath } from "../../shared/tokenPath.js";

export function jsonErrorHandler(err: any, req: any, res: any, next: any) {
  captureServerError(err, { stage: "express.unhandled", path: maskTokenPath(req?.originalUrl ?? "") });
  if (res.headersSent) return next(err);
  const status = Number(err?.status || err?.statusCode) || 500;
  res.status(status).json({
    error: status === 500 ? "INTERNAL_ERROR" : String(err?.code || "ERROR"),
    message: status === 500 ? "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." : String(err?.message || "")
  });
}
