export interface PartnerContractAgreement {
  partnerId: string;
  signedAt: string;
  signerName: string;
  version: string;
}

export const CONTRACT_VERSION = "v1.0-2026";
export const STORAGE_PREFIX = "coway_partner_contract_";

export function getContractDetails() {
  return {
    version: CONTRACT_VERSION,
    title: "코웨이 더좋은 공식대리점 표준 업무 위탁 계약서",
    // 미배선 값. 실제 수수료는 관리자가 Firestore 에 설정하는 commission.byCategory 를 따른다(WalletCard 참조).
    commissionRate: 50000,
    paymentDay: "매월 말일 (주말·공휴일인 경우 익영업일)",
    taxRate: "3.3% (소득세 3% + 지방소득세 0.3%)",
    prohibitions: [
      "고객 개인정보의 무단 보관 및 외부 제3자 유출 금지",
      "공정거래위원회 가이드라인에 따른 경제적 이해관계 표기 의무 준수",
      "허위·과장 광고 및 코웨이 본사 사칭 금지",
    ],
  };
}

export function isContractAccepted(partnerId: string): boolean {
  if (!partnerId) return false;
  if (typeof localStorage === "undefined") return false;

  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${partnerId}`);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as PartnerContractAgreement;
    return Boolean(parsed.signedAt && parsed.version === CONTRACT_VERSION);
  } catch {
    return false;
  }
}

export function saveContractAcceptance(
  partnerId: string,
  signerName: string
): PartnerContractAgreement {
  if (!partnerId || !signerName.trim()) {
    throw new Error("파트너 식별자와 서명자 성명이 필요합니다.");
  }

  const record: PartnerContractAgreement = {
    partnerId,
    signerName: signerName.trim(),
    signedAt: new Date().toISOString(),
    version: CONTRACT_VERSION,
  };

  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${partnerId}`, JSON.stringify(record));
    } catch {
      // ignore storage write error
    }
  }

  return record;
}

export function clearContractAcceptance(partnerId: string): void {
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.removeItem(`${STORAGE_PREFIX}${partnerId}`);
    } catch {
      // ignore
    }
  }
}
