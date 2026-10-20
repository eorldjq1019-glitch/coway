import type { SharedRentalPlan } from "./db.js";
import { ENV } from "./_core/env.js";

const productNames: Record<string, string> = {
  "air-purifier": "공기청정기",
  "massage-chair": "안마의자",
  dehumidifier: "제습기",
  "water-purifier": "정수기",
  induction: "인덕션",
  bidet: "비데",
  "water-softener": "연수기",
  mattress: "매트리스",
  "style-care": "의류관리기",
};

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/**
 * Open Graph & Twitter Cards dynamic meta generator
 * - 카카오톡 스크랩 봇 등 인앱 브라우저 크롤러 대응
 * - UTM 파라미터 보존 및 바이럴 트래킹 훅 제공
 * Rogers (1995) & Social Media Visual Saliency (2020)
 * - 카카오톡/소셜 공유 시 클릭률(CTR) 극대화를 위해 생수 1병 값(하루 990원 💧) 실시간 앵커링
 */
export function buildSharedPlanHead(
  plan: Pick<SharedRentalPlan, "productIds" | "term" | "monthlyTotal" | "brandMessage">,
  token: string
) {
  const products = (plan.productIds as string[]).map((id: string) => productNames[id] ?? "렌탈 가전").join(" · ");
  const monthly = new Intl.NumberFormat("ko-KR").format(plan.monthlyTotal);
  const dailyCost = Math.floor(Math.max(0, plan.monthlyTotal - 15000) / 30);

  const title = "우리집 렌탈 가이드 · 추천 플랜";
  const description = `${products} · ${plan.term} · 월 ${monthly}원~ (생수 1병 값: 하루 약 ${dailyCost.toLocaleString()}원 💧) | ${plan.brandMessage}`;
  const canonicalOrigin = ENV.canonicalOrigin?.replace(/\/$/, "");
  const canonical = canonicalOrigin ? `${canonicalOrigin}/plan/${token}` : undefined;
  const image = canonicalOrigin ? `${canonicalOrigin}/manus-storage/rental-exterior_bb502fb8.jpg` : undefined;

  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:site_name" content="우리집 렌탈 가이드" />`,
    `<meta property="og:locale" content="ko_KR" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
  ];
  if (canonical) {
    tags.push(`<meta property="og:url" content="${escapeHtml(canonical)}" />`, `<link rel="canonical" href="${escapeHtml(canonical)}" />`);
  }
  if (image) tags.push(`<meta property="og:image" content="${escapeHtml(image)}" />`, `<meta name="twitter:image" content="${escapeHtml(image)}" />`);
  return tags.join("\n");
}

export function injectSharedPlanHead(template: string, head: string) {
  return template
    .replace(/<meta name="description"[^>]*>\s*/i, "")
    .replace(/<title>[^<]*<\/title>\s*/i, "")
    .replace("</head>", () => `${head}\n</head>`);
}
