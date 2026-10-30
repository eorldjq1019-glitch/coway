import { BUSINESS_INFO_DEFAULTS } from "@shared/businessInfoDefaults";
import type { FooterColumn } from "./doodle/types";

export interface BuildFooterColumnsParams {
  biz?: {
    companyName?: string | null;
    ceoName?: string | null;
    bizNumber?: string | null;
    mailOrderNumber?: string | null;
    address?: string | null;
    csPhone?: string | null;
    email?: string | null;
  } | null;
  customerSiteUrl?: string;
  hide?: {
    calc?: boolean;
    reviews?: boolean;
    what?: boolean;
    faq?: boolean;
  };
}

export function buildFooterColumns({
  biz,
  customerSiteUrl = "",
  hide,
}: BuildFooterColumnsParams = {}): FooterColumn[] {
  const exploreLinks = [
    !hide?.what && { label: "하는 일", href: "#what" },
    !hide?.calc && { label: "수입 계산", href: "#calc" },
    !hide?.reviews && { label: "활동 후기", href: "#reviews" },
    !hide?.faq && { label: "자주 묻는 질문", href: "#faq" },
  ].filter(Boolean) as { label: string; href: string }[];

  const cleanCustomerUrl = (customerSiteUrl || "").trim().replace(/\/$/, "");
  const officialLinks = [
    cleanCustomerUrl ? { label: "공식대리점 안내", href: cleanCustomerUrl } : null,
    { label: "개인정보처리방침", href: "/privacy" },
    { label: "이용약관", href: "/terms" },
  ].filter(Boolean) as { label: string; href: string }[];

  const companyName = (biz?.companyName?.trim() || BUSINESS_INFO_DEFAULTS.companyName).trim();
  const ceoName = (biz?.ceoName?.trim() || BUSINESS_INFO_DEFAULTS.ceoName).trim();
  const bizNumber = (biz?.bizNumber?.trim() || BUSINESS_INFO_DEFAULTS.bizNumber).trim();
  const mailOrderNumber = (biz?.mailOrderNumber?.trim() || BUSINESS_INFO_DEFAULTS.mailOrderNumber).trim();
  const address = (biz?.address?.trim() || BUSINESS_INFO_DEFAULTS.address).trim();
  const csPhone = (biz?.csPhone?.trim() || BUSINESS_INFO_DEFAULTS.csPhone).trim();
  const email = (biz?.email?.trim() || BUSINESS_INFO_DEFAULTS.email).trim();

  const bizItems = [
    companyName ? `상호: ${companyName}` : null,
    ceoName ? `대표: ${ceoName}` : null,
    bizNumber ? `사업자등록번호: ${bizNumber}` : null,
    mailOrderNumber ? `통신판매업 신고: ${mailOrderNumber}` : null,
    address ? `주소: ${address}` : null,
    csPhone ? `고객센터: ${csPhone}` : null,
    email ? `이메일: ${email}` : null,
  ].filter(Boolean) as string[];

  const bizLinks = bizItems.map((item) => ({ label: item }));

  return [
    { title: "둘러보기", links: exploreLinks },
    { title: "공식 안내", links: officialLinks },
    { title: "사업자 정보", links: bizLinks },
  ];
}
