// C:/tmp/of1/customer-home/scripts/officialPriceParse.mjs

export function parsePriceText(text) {
  if (!text || typeof text !== "string") {
    return {
      baseFee: null,
      contractFee: null,
      promoFee: null,
      promoMonths: null,
      monthlyFee: null,
    };
  }

  const idx = text.indexOf("예상 렌탈료");
  const targetText = idx !== -1 ? text.slice(idx, idx + 300) : text.slice(0, 300);

  // baseFee = "예상 렌탈료" 바로 뒤 첫 월 ([\d,]+)원
  let baseFee = null;
  const baseMatch = targetText.match(/예상\s*렌탈료\s*월\s*([\d,]+)원/);
  if (baseMatch) {
    baseFee = parseInt(baseMatch[1].replace(/,/g, ""), 10);
  }

  // contractFee = 기본 약정 할인 렌탈료 월 ([\d,]+)원
  let contractFee = null;
  const contractMatch = targetText.match(/기본\s*약정\s*할인\s*렌탈료\s*월\s*([\d,]+)원/);
  if (contractMatch) {
    contractFee = parseInt(contractMatch[1].replace(/,/g, ""), 10);
  }

  // promoFee / promoMonths = 월 ([\d,]+)원\s*렌탈료\s*(\d+)개월
  let promoFee = null;
  let promoMonths = null;
  const promoMatch = targetText.match(/월\s*([\d,]+)원\s*렌탈료\s*(\d+)개월/);
  if (promoMatch) {
    promoFee = parseInt(promoMatch[1].replace(/,/g, ""), 10);
    promoMonths = parseInt(promoMatch[2], 10);
  }

  const monthlyFee = contractFee ?? baseFee;

  return {
    baseFee,
    contractFee,
    promoFee,
    promoMonths,
    monthlyFee,
  };
}

export function yearsLabelToMonths(label) {
  if (!label || typeof label !== "string") return null;
  const trimmed = label.trim();
  switch (trimmed) {
    case "3년":
      return 36;
    case "5년":
      return 60;
    case "6년":
      return 72;
    case "7년":
      return 84;
    case "9년":
      return 108;
    default:
      return null;
  }
}

export function careLabelToType(label) {
  if (!label || typeof label !== "string") return null;
  const trimmed = label.trim();
  if (trimmed === "방문관리") return "visit";
  if (trimmed === "자가관리") return "self";
  return null;
}

export function toIsoFromSeconds(sec) {
  if (typeof sec !== "number" || isNaN(sec)) return null;
  // 초 단위 실수 -> 밀리초 변환 후 Date 생성
  const ms = Math.round(sec * 1000);
  return new Date(ms).toISOString();
}
