import type { Express, Request, Response, NextFunction } from "express";
import {
  GOOGLE_VERIFICATION_FILE_REGEX,
  NAVER_VERIFICATION_FILE_REGEX,
  SITE_VERIFICATION_KEY,
} from "../../shared/homeBenefits.js";
import { listPublicSystemConfigs } from "../db.js";

export function registerSiteVerificationRoutes(app: Express) {
  app.get("/:file", async (req: Request, res: Response, next: NextFunction) => {
    const fileName = req.params.file;
    const isGoogle = GOOGLE_VERIFICATION_FILE_REGEX.test(fileName);
    const isNaver = NAVER_VERIFICATION_FILE_REGEX.test(fileName);

    if (!isGoogle && !isNaver) {
      return next();
    }

    try {
      const fetchPromise = listPublicSystemConfigs();
      const timeoutPromise = new Promise<{ key: string; valueJson: any }[]>((_, reject) =>
        setTimeout(() => reject(new Error("Timeout")), 2000)
      );
      const configs = await Promise.race([fetchPromise, timeoutPromise]);
      const siteVer = configs.find((c) => c.key === SITE_VERIFICATION_KEY);
      if (!siteVer?.valueJson || typeof siteVer.valueJson !== "object") {
        return res.status(404).type("text/plain").send("Not Found");
      }

      const data = siteVer.valueJson as Record<string, unknown>;
      if (isGoogle) {
        const expected = typeof data.google === "string" ? data.google.trim() : "";
        if (!expected || fileName !== expected) {
          return res.status(404).type("text/plain").send("Not Found");
        }
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        return res.status(200).send(`google-site-verification: ${fileName}`);
      }

      if (isNaver) {
        const expected = typeof data.naver === "string" ? data.naver.trim() : "";
        if (!expected || fileName !== expected) {
          return res.status(404).type("text/plain").send("Not Found");
        }
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        return res.status(200).send(`naver-site-verification: ${fileName}`);
      }

      return res.status(404).type("text/plain").send("Not Found");
    } catch {
      return res.status(404).type("text/plain").send("Not Found");
    }
  });
}
