import React from "react";
import { trpc } from "@/lib/trpc";
import { TextSizeControl } from "./TextSizeControl";
import { BUSINESS_INFO_DEFAULTS } from "@shared/businessInfoDefaults";

interface SiteFooterProps {
  className?: string;
}

export function SiteFooter({ className = "" }: SiteFooterProps) {
  const { data } = trpc.public.config.useQuery();
  const customerSiteUrl = (import.meta.env.VITE_CUSTOMER_SITE_URL || "").replace(/\/$/, "");
  const biz = data?.businessInfo;
  const companyName = (biz?.companyName?.trim() || BUSINESS_INFO_DEFAULTS.companyName).trim();
  const ceoName = (biz?.ceoName?.trim() || BUSINESS_INFO_DEFAULTS.ceoName).trim();
  const bizNumber = (biz?.bizNumber?.trim() || BUSINESS_INFO_DEFAULTS.bizNumber).trim();
  const mailOrderNumber = (biz?.mailOrderNumber?.trim() || BUSINESS_INFO_DEFAULTS.mailOrderNumber).trim();
  const address = (biz?.address?.trim() || BUSINESS_INFO_DEFAULTS.address).trim();
  const csPhone = (biz?.csPhone?.trim() || BUSINESS_INFO_DEFAULTS.csPhone).trim();
  const email = (biz?.email?.trim() || BUSINESS_INFO_DEFAULTS.email).trim();

  const bizParts = [
    companyName ? `상호: ${companyName}` : null,
    ceoName ? `대표자: ${ceoName}` : null,
    bizNumber ? `사업자등록번호: ${bizNumber}` : null,
    mailOrderNumber ? `통신판매업신고: ${mailOrderNumber}` : null,
    address ? `주소: ${address}` : null,
    csPhone ? `고객센터: ${csPhone}` : null,
    email ? `이메일: ${email}` : null,
  ].filter(Boolean) as string[];

  return (
    <footer className={`coway-footer site-footer pb-24 sm:pb-28 ${className}`.trim()}>
      <div className="flex justify-center mb-4 sm:hidden">
        <TextSizeControl />
      </div>
      <div className="footer-links flex items-center justify-center gap-2">
        <a href="/privacy">
          개인정보처리방침
        </a>
        <span className="footer-divider">|</span>
        <a href="/terms">
          이용약관
        </a>
      </div>

      {bizParts.length > 0 && (
        <p className="footer-biz-info" data-testid="footer-biz-info">
          {bizParts.join(" | ")}
        </p>
      )}

      <p className="footer-copyright">
        © {companyName || "코웨이 더좋은 공식대리점 지점 운영"}
      </p>
    </footer>
  );
}

export default SiteFooter;
