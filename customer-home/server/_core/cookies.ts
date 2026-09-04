import type { CookieOptions, Request } from "express";
import { getProcessEnv } from "./env.js";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

function isIpAddress(host: string) {
  // Basic IPv4 check and IPv6 presence detection.
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true;
  return host.includes(":");
}

function isSecureRequest(req: Request) {
  if (req.secure || (req as any).protocol === "https") return true;
  const proto = req.headers?.["x-forwarded-proto"];
  if (typeof proto === "string" && proto.split(",")[0].trim() === "https") {
    return true;
  }
  return false;
}

export function getSessionCookieOptions(req: Request): CookieOptions {
  const isProd = getProcessEnv().NODE_ENV === "production";
  return {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: isProd ? true : isSecureRequest(req),
  };
}
