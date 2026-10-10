import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const adminPathFile = path.resolve(__dirname, "../../client/src/lib/adminPath.ts");

const content = fs.readFileSync(adminPathFile, "utf8");
const match = content.match(/ADMIN_BASE\s*=\s*"([^"]+)"/);
if (!match || !match[1]) {
  throw new Error(`[adminBase] Could not find ADMIN_BASE in ${adminPathFile}`);
}

export const ADMIN_BASE = match[1];

export function toAdminUrl(u) {
  if (typeof u !== "string") return u;
  try {
    const parsed = new URL(u, "http://x");
    const p = parsed.pathname;
    if (p === "/admin" || p.startsWith("/admin/")) {
      parsed.pathname = ADMIN_BASE + p.slice("/admin".length);
      if (u.startsWith("http")) {
        return parsed.href;
      }
      return parsed.pathname + parsed.search + parsed.hash;
    }
    return u;
  } catch {
    return u;
  }
}

export function wrapPageGoto(page) {
  const goto = page.goto.bind(page);
  page.goto = (u, o) => goto(toAdminUrl(u), o);
  return page;
}
