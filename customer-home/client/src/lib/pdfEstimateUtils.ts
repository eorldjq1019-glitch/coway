import { Product } from "@/components/home/types";

export interface EstimateOptions {
  selectedProducts: Product[];
  term: string;
  totalMonthlyFee: number;
  formattedTotalMonthlyFee: string;
  customerName?: string;
  customerPhone?: string;
  consultationDate?: string;
  branchName?: string;
}

/**
 * 렌탈 견적서 HTML 문자열 생성 (인쇄 및 PDF 저장용)
 */
export function generateEstimateHtml(options: EstimateOptions): string {
  const {
    selectedProducts,
    term,
    formattedTotalMonthlyFee,
    customerName = "고객",
    consultationDate = new Date().toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" }),
    branchName = "코웨이 지점 공식 직영점",
  } = options;

  const productRows = selectedProducts
    .map(
      (p, i) => `
      <tr>
        <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; text-align: center;">${i + 1}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; font-weight: 600;">${p.name} <small style="color: #6b7280;">(${p.category})</small></td>
        <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; text-align: center;">${p.rentalPlans?.[term] ? `${term}년 약정` : "기본 약정"}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; text-align: right; font-weight: 700; color: #0d6e5e;">${p.rentalPlans?.[term] ? `${p.rentalPlans[term].toLocaleString()}원/월` : p.price}</td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <title>코웨이 공식 맞춤 렌탈 견적서 - ${customerName}님</title>
  <style>
    @page { size: A4 portrait; margin: 15mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Pretendard", "Segoe UI", sans-serif; color: #1f2937; margin: 0; padding: 20px; background: #fff; }
    .estimate-box { max-width: 800px; margin: 0 auto; border: 1px solid #e5e7eb; padding: 32px; border-radius: 12px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0d6e5e; padding-bottom: 16px; margin-bottom: 24px; }
    .title { font-size: 24px; font-weight: 800; color: #0d6e5e; margin: 0; }
    .subtitle { font-size: 13px; color: #6b7280; margin-top: 4px; }
    .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 24px; background: #f9fafb; border-radius: 8px; font-size: 13px; }
    .meta-table td { padding: 8px 12px; border: 1px solid #e5e7eb; }
    .meta-label { font-weight: 700; background: #f3f4f6; width: 100px; }
    .product-table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 24px; }
    .product-table th { background: #0d6e5e; color: #fff; padding: 10px; font-weight: 600; }
    .total-box { background: #e5f7f1; border: 1px solid #a3e6d2; padding: 16px 20px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
    .total-title { font-size: 15px; font-weight: 700; color: #064e3b; margin: 0; }
    .total-fee { font-size: 24px; font-weight: 900; color: #0d6e5e; margin: 0; }
    .notice { font-size: 11px; color: #6b7280; line-height: 1.6; border-top: 1px dashed #d1d5db; padding-top: 16px; }
    .print-btn { display: inline-block; padding: 10px 20px; background: #0d6e5e; color: #fff; text-decoration: none; border-radius: 6px; font-weight: 700; font-size: 14px; cursor: pointer; border: none; }
    @media print { .no-print { display: none !important; } .estimate-box { border: none; padding: 0; } }
  </style>
</head>
<body>
  <div class="estimate-box">
    <div class="no-print" style="margin-bottom: 20px; text-align: right;">
      <button class="print-btn" onclick="window.print()">🖨️ 견적서 인쇄 / PDF 저장</button>
    </div>
    <div class="header">
      <div>
        <h1 class="title">COWAY 렌탈 공식 견적서</h1>
        <p class="subtitle">우리집 3D 스마트 홈케어 맞춤 견적</p>
      </div>
      <div style="text-align: right; font-size: 12px; color: #6b7280;">
        <p style="margin: 0; font-weight: 700; color: #1f2937;">${branchName}</p>
        <p style="margin: 2px 0 0;">발행일자: ${consultationDate}</p>
      </div>
    </div>
    <table class="meta-table">
      <tr>
        <td class="meta-label">고객명</td>
        <td>${customerName} 님</td>
        <td class="meta-label">선택 약정</td>
        <td>${term}년 의무 약정</td>
      </tr>
      <tr>
        <td class="meta-label">선택 제품수</td>
        <td>총 ${selectedProducts.length}개 품목</td>
        <td class="meta-label">제휴 혜택</td>
        <td>제휴카드 전월 실적 시 최대 25,000원 추가 할인</td>
      </tr>
    </table>
    <table class="product-table">
      <thead>
        <tr>
          <th style="width: 50px;">순번</th>
          <th>제품명 및 카테고리</th>
          <th style="width: 120px;">약정 조건</th>
          <th style="width: 140px; text-align: right;">월 렌탈료</th>
        </tr>
      </thead>
      <tbody>
        ${productRows.length ? productRows : '<tr><td colspan="4" style="text-align:center; padding:20px; color:#9ca3af;">선택된 제품이 없습니다.</td></tr>'}
      </tbody>
    </table>
    <div class="total-box">
      <div>
        <p class="total-title">예상 월 렌탈료 합계</p>
        <small style="color: #047857;">(부가세 및 정기 필터/점검 관리 서비스 포함)</small>
      </div>
      <p class="total-fee">${formattedTotalMonthlyFee}</p>
    </div>
    <div class="notice">
      • 본 견적서는 고객 맞춤 상담용 참고 자료이며, 프로모션 및 제휴카드 적용에 따라 최종 납부 금액이 상이할 수 있습니다.<br>
      • 설치비 및 등록비 면제 혜택은 본사 프로모션 기준에 따릅니다.<br>
      • 문의: 지점 공식 상담 센터 (해피콜 및 방문 케어 지원)
    </div>
  </div>
</body>
</html>`;
}

/**
 * 브라우저 새 창으로 견적서를 띄우고 즉시 인쇄/PDF 대화상자 호출
 */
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
