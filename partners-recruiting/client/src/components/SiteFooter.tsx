import React from "react";
import { trpc } from "@/lib/trpc";
import { TextSizeControl } from "./TextSizeControl";
import { CmsUnconfiguredBadge } from "./CmsUnconfiguredBadge";

interface SiteFooterProps {
  className?: string;
}

export function SiteFooter({ className = "" }: SiteFooterProps) {
  const { data } = trpc.public.config.useQuery();
  const customerSiteUrl = (import.meta.env.VITE_CUSTOMER_SITE_URL || "").replace(/\/$/, "");
  const biz = data?.businessInfo;
  const companyName = biz?.companyName?.trim();

  const bizParts = [
    companyName ? `상호: ${companyName}` : null,
    biz?.bizNumber?.trim() ? `사업자등록번호: ${biz.bizNumber.trim()}` : null,
    biz?.address?.trim() ? `주소: ${biz.address.trim()}` : null,
    biz?.csPhone?.trim() ? `고객센터: ${biz.csPhone.trim()}` : null,
  ].filter(Boolean) as string[];

  return (
    <footer className={`coway-footer site-footer ${className}`.trim()}>
      <div className="flex justify-center mb-4 sm:hidden">
        <TextSizeControl />
      </div>
      <div className="footer-links">
        <a href={`${customerSiteUrl}/privacy`} target="_blank" rel="noopener noreferrer">
          개인정보처리방침
        </a>
        <span className="footer-divider">|</span>
        <a href={`${customerSiteUrl}/terms`} target="_blank" rel="noopener noreferrer">
          이용약관
        </a>
      </div>

      {bizParts.length > 0 && (
        <p className="footer-biz-info" data-testid="footer-biz-info">
          {bizParts.join(" | ")}
        </p>
      )}

      <p className="footer-copyright">
        © {companyName || "코웨이 파트너스 지점 운영"}
        {bizParts.length === 0 && <CmsUnconfiguredBadge label="사업자정보" />}
      </p>
    </footer>
  );
}

export default SiteFooter;
