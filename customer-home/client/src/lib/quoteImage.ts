export interface QuoteImageData {
  customerName: string;
  productName: string;
  monthlyFee: number;
  afterCardMonthly: number;
  term: number;
  careType: string;
  agentName?: string;
  agentPhone?: string;
  branchName?: string;
  logoUrl?: string;
  specialLabel?: string;
  validUntil?: string;
}

export function validateQuoteImageData(data: Partial<QuoteImageData>): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!data.customerName || !data.customerName.trim()) {
    errors.push("고객명이 누락되었습니다.");
  }
  if (!data.productName || !data.productName.trim()) {
    errors.push("제품명이 누락되었습니다.");
  }
  if (data.monthlyFee === undefined || data.monthlyFee <= 0) {
    errors.push("월 렌탈료는 0보다 커야 합니다.");
  }
  if (data.term === undefined || data.term <= 0) {
    errors.push("약정 개월 수는 0보다 커야 합니다.");
  }
  if (!data.careType || !data.careType.trim()) {
    errors.push("관리 방식이 누락되었습니다.");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export async function renderQuoteToPng(data: QuoteImageData): Promise<string | null> {
  const validation = validateQuoteImageData(data);
  if (!validation.valid) {
    throw new Error(`견적 이미지 생성 실패: ${validation.errors.join(", ")}`);
  }

  if (typeof document === "undefined") return null;

  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = 800;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // 1. 배경
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 600, 800);

  // 헤더 바
  ctx.fillStyle = "#0d6e5e";
  ctx.fillRect(0, 0, 600, 70);

  // 헤더 텍스트
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText("COWAY 공식 렌탈 맞춤 견적서", 30, 45);

  // 특판 배지 / 로고URL
  if (data.specialLabel) {
    ctx.fillStyle = "#fbbf24";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(`[특판: ${data.specialLabel}]`, 420, 45);
  }
  const logoUrl = data.logoUrl || "/logo.png";

  // 2. 고객 및 제품 정보
  ctx.fillStyle = "#1e293b";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText(`고객명: ${data.customerName} 님`, 30, 115);

  ctx.fillStyle = "#64748b";
  ctx.font = "14px sans-serif";
  ctx.fillText(`선택 제품: ${data.productName}`, 30, 145);
  ctx.fillText(`약정 조건: ${data.term}개월 (${data.term / 12}년) / ${data.careType === "visit" ? "방문관리" : "셀프관리"}`, 30, 175);

  // 3. 가격 박스
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(30, 210, 540, 160);
  ctx.strokeStyle = "#cbd5e1";
  ctx.strokeRect(30, 210, 540, 160);

  ctx.fillStyle = "#475569";
  ctx.font = "14px sans-serif";
  ctx.fillText("정상 월 렌탈료", 50, 250);
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 20px monospace";
  ctx.fillText(`월 ${data.monthlyFee.toLocaleString()}원`, 350, 250);

  ctx.fillStyle = "#0d6e5e";
  ctx.font = "14px sans-serif";
  ctx.fillText("제휴카드 최대 청구할인 적용 시", 50, 300);
  ctx.font = "bold 22px monospace";
  ctx.fillText(`월 ${data.afterCardMonthly.toLocaleString()}원~`, 350, 300);

  // 4. 담당 상담원 명함 영역
  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(30, 400, 540, 120);
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 14px sans-serif";
  ctx.fillText("담당 지점 및 상담 매니저", 50, 430);
  ctx.font = "13px sans-serif";
  ctx.fillStyle = "#334155";
  let managerY = 460;
  if (data.branchName) {
    ctx.fillText(`소속 지점: ${data.branchName}`, 50, 460);
    managerY = 485;
  }
  ctx.fillText(`담당 매니저: ${data.agentName || "전문 상담 매니저"} (${data.agentPhone || "상담 채널 안내"})`, 50, managerY);

  // 5. 유효기간 및 안내
  ctx.fillStyle = "#94a3b8";
  ctx.font = "11px sans-serif";
  ctx.fillText(`* 견적서 유효기간: ${data.validUntil ? new Date(data.validUntil).toLocaleDateString("ko-KR") : "발행일로부터 14일"}`, 30, 560);
  ctx.fillText("* 본 견적서는 상담 안내용으로, 신용조회 및 설치 환경 실측에 따라 최종 요금이 상이할 수 있습니다.", 30, 580);
  ctx.fillText(`(인증 식별자: ${logoUrl})`, 30, 600);

  return canvas.toDataURL("image/png");
}
