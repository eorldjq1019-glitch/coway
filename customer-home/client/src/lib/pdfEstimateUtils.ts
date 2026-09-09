import { Product } from "@/components/home/types";
import { getCardDiscount } from "./cardDiscount";

// 호출부가 "5년" 또는 "5" 로 제각각 넘긴다. 숫자만 뽑아 "5년" 한 가지 표기로 통일한다.
// (rentalPlans 의 키도 "3년"/"5년"/"7년"/"9년" 형태라 조회 키로 같이 쓴다.)
function formatTermLabel(term: string): string {
  const years = String(term).replace(/\D/g, "");
  return years ? `${years}년` : String(term);
}

export interface EstimateOptions {
  selectedProducts: Product[];
  term: string;
  totalMonthlyFee: number;
  formattedTotalMonthlyFee: string;
  customerName?: string;
  customerPhone?: string;
  consultationDate?: string;
  branchName?: string;
  pricingRules?: any;
  cardDiscount?: number;
}

export function generateEstimateHtml(options: EstimateOptions): string {
  const {
    selectedProducts,
    term,
    totalMonthlyFee,
    formattedTotalMonthlyFee,
    customerName = "고객",
    consultationDate = new Date().toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" }),
    branchName,
    pricingRules,
    cardDiscount: propDiscount,
  } = options;

  const cardDiscount = propDiscount ?? getCardDiscount(pricingRules);
  const hasCardDiscount = cardDiscount > 0;
  const netMonthly = hasCardDiscount ? Math.max(0, totalMonthlyFee - cardDiscount) : totalMonthlyFee;
  const dailyCost = Math.floor(netMonthly / 30);
  const termLabel = formatTermLabel(term);

  const productRows = selectedProducts
    .map(
      (p, i) => `
      <tr>
        <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: center;">${i + 1}</td>
        <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; font-weight: 600;">${p.name} <small style="color: #6b7280;">(${p.category})</small></td>
        <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: center;">${p.rentalPlans?.[termLabel] ? `${termLabel} 약정` : "기본 약정"}</td>
        <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: right; font-weight: 700; color: #0284c7;">${p.rentalPlans?.[termLabel] ? `${p.rentalPlans[termLabel].toLocaleString()}원/월` : p.price}</td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <title>코웨이 공식 맞춤 렌탈 견적서 - ${customerName}님</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Pretendard", sans-serif; color: #1f2937; margin: 0; padding: 16px; background: #fff; }
    .estimate-box { max-width: 780px; margin: 0 auto; border: 1px solid #e5e7eb; padding: 24px; border-radius: 10px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0284c7; padding-bottom: 12px; margin-bottom: 16px; }
    .title { font-size: 22px; font-weight: 800; color: #0284c7; margin: 0; }
    .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; background: #f9fafb; font-size: 12px; }
    .meta-table td { padding: 6px 10px; border: 1px solid #e5e7eb; }
    .meta-label { font-weight: 700; background: #f3f4f6; width: 90px; }
    .product-table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px; }
    .product-table th { background: #0284c7; color: #fff; padding: 8px; font-weight: 600; }
    .receipt-card { background: #fdfbf9; border: 1.5px solid #e7dfd5; padding: 14px 18px; border-radius: 8px; margin-bottom: 16px; font-size: 12px; }
    .print-btn { padding: 8px 16px; background: #0284c7; color: #fff; border-radius: 6px; font-weight: 700; font-size: 13px; cursor: pointer; border: none; }
    @media print { .no-print { display: none !important; } .estimate-box { border: none; padding: 0; } }
  </style>
</head>
<body>
  <div class="estimate-box">
    <div class="no-print" style="margin-bottom: 12px; text-align: right;">
      <button class="print-btn" onclick="window.print()">🖨️ 견적서 인쇄 / PDF 저장</button>
    </div>
    <div class="header">
      <div>
        <h1 class="title">COWAY 렌탈 공식 견적서</h1>
        <p style="font-size: 12px; color: #6b7280; margin: 2px 0 0;">우리집 3D 스마트 홈케어 4단 투명 렌탈 플랜</p>
      </div>
      <div style="text-align: right; font-size: 11px; color: #6b7280;">
        ${branchName ? `<p style="margin: 0; font-weight: 700; color: #1f2937;">${branchName}</p>` : ""}
        <p style="margin: 2px 0 0;">발행일자: ${consultationDate}</p>
      </div>
    </div>
    <table class="meta-table">
      <tr><td class="meta-label">고객명</td><td>${customerName} 님</td><td class="meta-label">선택 약정</td><td>${termLabel} 의무 약정</td></tr>
      <tr><td class="meta-label">선택 제품</td><td>총 ${selectedProducts.length}개 품목</td><td class="meta-label">제휴 혜택</td><td>${hasCardDiscount ? `제휴카드 전월 실적 시 -${cardDiscount.toLocaleString()}원/월 할인` : "제휴카드 할인은 상담 시 안내"}</td></tr>
    </table>
    <table class="product-table">
      <thead><tr><th style="width:40px;">순번</th><th>제품명 및 카테고리</th><th style="width:100px;">약정</th><th style="width:120px; text-align:right;">월 렌탈료</th></tr></thead>
      <tbody>${productRows.length ? productRows : '<tr><td colspan="4" style="text-align:center; padding:15px;">선택 제품 없음</td></tr>'}</tbody>
    </table>
    
    <div class="receipt-card">
      <div style="display:flex; justify-content:space-between; margin-bottom:4px; color:#78716c;">
        <span>1. 정규 월 렌탈료 합계</span><span style="text-decoration:line-through;">월 ${formattedTotalMonthlyFee}원</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:4px; color:#059669; font-weight:600;">
        <span>2. 제휴카드 전월 실적 청구할인</span><span>${hasCardDiscount ? `-${cardDiscount.toLocaleString()}원/월` : "상담 시 안내"}</span>
      </div>
      <div style="display:flex; justify-content:space-between; padding-top:6px; border-top:1px solid #e7dfd5; font-size:14px; font-weight:800; color:#1f2937;">
        <span>3. 최종 예상 실납부액</span><span style="color:#a25530; font-size:16px;">${hasCardDiscount ? `월 ${netMonthly.toLocaleString()}원` : `월 ${totalMonthlyFee.toLocaleString()}원 (제휴카드 할인은 상담 시 안내)`}</span>
      </div>
      <div style="margin-top:8px; background:#fff; border:1px solid #fed7aa; padding:6px 10px; border-radius:6px; display:flex; justify-content:space-between; font-weight:700; color:#ea580c;">
        <span>4. 하루 체감 환산가</span><span>생수 1병 값: 하루 약 ${dailyCost.toLocaleString()}원</span>
      </div>
    </div>

    <div style="font-size:10px; color:#6b7280; line-height:1.5; border-top:1px dashed #d1d5db; padding-top:10px;">
      • 등록비·설치비 전액 면제 · 의무사용기간 만료 시 소유권 이전 또는 신제품 무상 업그레이드<br>
      • 문의: 코웨이 공식 지점 전담 상담 센터
    </div>
  </div>
</body>
</html>`;
}

export function openEstimatePdfWindow(options: EstimateOptions): void {
  const html = generateEstimateHtml(options);
  const printWindow = window.open("", "_blank", "width=850,height=900,menubar=no,toolbar=no,location=no,status=no");
  if (!printWindow) {
    alert("팝업이 차단되었습니다. 팝업 허용 후 다시 시도해 주세요.");
    return;
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}

export function downloadEstimateImage(options: EstimateOptions): void {
  const { selectedProducts, term, formattedTotalMonthlyFee, customerName = "고객" } = options;
  const cardDiscount = options.cardDiscount ?? getCardDiscount(options.pricingRules);
  const hasCardDiscount = cardDiscount > 0;
  const netMonthly = hasCardDiscount ? Math.max(0, options.totalMonthlyFee - cardDiscount) : options.totalMonthlyFee;
  const dailyCost = Math.floor(netMonthly / 30);
  const termLabel = formatTermLabel(term);

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = 800;
  const baseH = 460 + selectedProducts.length * 52;
  canvas.width = w;
  canvas.height = baseH;
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, w, baseH);
  ctx.fillStyle = "#0284c7";
  ctx.fillRect(0, 0, w, 90);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("COWAY 렌탈 공식 견적 카드", 30, 45);
  ctx.fillStyle = "#e0f2fe";
  ctx.font = "13px sans-serif";
  ctx.fillText(`${customerName}님 맞춤 플랜 · ${termLabel} 약정 · 생수 1병 값: 하루 약 ${dailyCost.toLocaleString()}원`, 30, 72);

  let startY = 120;
  selectedProducts.forEach((p, idx) => {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(30, startY, w - 60, 42);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText(`${idx + 1}. [${p.category}] ${p.name}`, 44, startY + 26);
    ctx.textAlign = "right";
    ctx.fillText(p.price, w - 44, startY + 26);
    ctx.textAlign = "left";
    startY += 48;
  });

  ctx.fillStyle = "#172554";
  ctx.fillRect(30, startY + 10, w - 60, 70);
  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 20px sans-serif";
  const finalSummaryText = hasCardDiscount
    ? `실납부 월 ${netMonthly.toLocaleString()}원~ (정가: ${formattedTotalMonthlyFee})`
    : `월 ${options.totalMonthlyFee.toLocaleString()}원 (제휴카드 할인은 상담 시 안내)`;
  ctx.fillText(finalSummaryText, 50, startY + 52);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = `코웨이_견적_${customerName}_${termLabel}.png`;
    link.href = blobUrl;
    link.click();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  }, "image/png");
}
