import { BUSINESS_INFO_DEFAULTS } from "../shared/businessInfoDefaults.ts";

export function resolveBizInfo(snapshotOrg) {
  const base = {
    companyName: BUSINESS_INFO_DEFAULTS.companyName || "",
    ceoName: BUSINESS_INFO_DEFAULTS.ceoName || "",
    bizNumber: BUSINESS_INFO_DEFAULTS.bizNumber || "",
    address: BUSINESS_INFO_DEFAULTS.address || "",
    csPhone: BUSINESS_INFO_DEFAULTS.csPhone || "",
    email: BUSINESS_INFO_DEFAULTS.email || "",
  };

  if (!snapshotOrg || typeof snapshotOrg !== "object") {
    return base;
  }

  const candidate = { ...snapshotOrg };
  if ((candidate.companyName === undefined || candidate.companyName === "") && typeof candidate.name === "string" && candidate.name.trim() !== "") {
    candidate.companyName = candidate.name;
  }
  if ((candidate.csPhone === undefined || candidate.csPhone === "") && typeof candidate.phone === "string" && candidate.phone.trim() !== "") {
    candidate.csPhone = candidate.phone;
  }

  const requiredDefaults = ["companyName", "ceoName", "bizNumber", "address"];
  for (const f of requiredDefaults) {
    const val = candidate[f];
    if (typeof val === "string") {
      const trimmed = val.trim();
      if (trimmed !== "") {
        base[f] = trimmed;
      }
    }
  }

  if (candidate.csPhone !== undefined) {
    base.csPhone = typeof candidate.csPhone === "string" ? candidate.csPhone.trim() : "";
  }
  if (candidate.email !== undefined) {
    base.email = typeof candidate.email === "string" ? candidate.email.trim() : "";
  }

  return base;
}

function defaultEscapeHtml(str) {
  if (typeof str !== "string") return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatStaticBizFooter(snapshotOrg, lang, dict = {}, escapeFn = defaultEscapeHtml) {
  const biz = resolveBizInfo(snapshotOrg);
  const lines = [
    `<p>상호: ${escapeFn(biz.companyName)}</p>`,
    `<p>대표자: ${escapeFn(biz.ceoName)}</p>`,
    `<p>사업자등록번호: ${escapeFn(biz.bizNumber)}</p>`,
    `<p>주소: ${escapeFn(biz.address)}</p>`,
    `<p>이메일: ${escapeFn(biz.email)}</p>`,
  ];
  if (biz.csPhone) {
    lines.push(`<p>대표전화: ${escapeFn(biz.csPhone)}</p>`);
  }
  const notice = lang === "ko"
    ? "본 쇼핑몰은 결제 시스템이 없으며, 모든 결제는 후불로 처리됩니다."
    : (dict && dict["footer.noPaymentNotice"]) || "";
  if (notice) {
    lines.push(`<p>${escapeFn(notice)}</p>`);
  }
  return `<footer id="static-biz" class="static-biz">${lines.join("")}</footer>`;
}

export function buildOrganizationJsonLd(snapshotOrg, baseUrl) {
  const biz = resolveBizInfo(snapshotOrg);
  const org = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: biz.companyName || "코웨이 공식대리점",
    url: baseUrl,
    address: {
      "@type": "PostalAddress",
      streetAddress: biz.address,
      addressCountry: "KR",
    },
  };
  if (biz.companyName && biz.companyName.trim() !== "") {
    org.legalName = biz.companyName.trim();
  }
  if (biz.bizNumber && biz.bizNumber.trim() !== "") {
    org.taxID = biz.bizNumber.trim();
  }
  if (biz.email && biz.email.trim() !== "") {
    org.email = biz.email.trim();
  }
  if (biz.csPhone && biz.csPhone.trim() !== "") {
    org.telephone = biz.csPhone.trim();
  }
  return org;
}
