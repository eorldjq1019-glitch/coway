import { firestore } from "../_core/firestore.js";

export interface LegalDoc {
  docId: string;
  title: string;
  contentMd: string;
  version: number;
  effectiveDate: string; // YYYY-MM-DD
  updatedAt: string;
  updatedBy: string;
}

export interface LegalDocHistoryItem {
  version: number;
  contentMd: string;
  effectiveDate: string;
  archivedAt: string;
  updatedBy: string;
}

const DEFAULT_PRIVACY_POLICY: Omit<LegalDoc, "docId"> = {
  title: "개인정보처리방침",
  version: 1,
  effectiveDate: "2026-09-01",
  updatedAt: new Date().toISOString(),
  updatedBy: "system_init",
  contentMd: `## 1. 개인정보의 처리 목적
코웨이 공식 판매 파트너(이하 "회사")는 렌탈 상담 신청, 견적 발송, 계약 체결 지원 및 고객 문의 응대를 위해 개인정보를 처리합니다.

## 2. 처리하는 개인정보의 항목
- 필수항목: 성명, 휴대전화번호, 상담 희망 일시, 관심 제품 정보
- 자동수집항목: 서비스 이용 기록, 접속 로그, 쿠키(추천인 식별코드)

## 3. 개인정보의 보유 및 이용 기간 (5년 법정 보관)
- 전자상거래 등에서의 소비자보호에 관한 법률 및 방문판매 등에 관한 법률에 따라 **5년간 안전하게 보관** 후 복구 불가능한 방법으로 영구 파기합니다.

## 4. 정보주체의 권리 및 행사 방법
고객은 언제든지 개인정보 열람, 정정, 삭제, 처리정지를 요구할 수 있으며 담당 부서를 통해 즉시 조치됩니다.`,
};

const DEFAULT_TERMS_OF_SERVICE: Omit<LegalDoc, "docId"> = {
  title: "서비스 이용약관",
  version: 1,
  effectiveDate: "2026-09-01",
  updatedAt: new Date().toISOString(),
  updatedBy: "system_init",
  contentMd: `## 1. 목적
본 약관은 코웨이 공식 판매 파트너가 제공하는 온라인 제품 체험, 렌탈 견적 계산 및 상담 예약 서비스의 이용 조건과 절차를 규정함을 목적으로 합니다.

## 2. 서비스의 제공
회사는 고객에게 최적의 환경을 제공하기 위해 3D 쇼룸 투어, 견적 시뮬레이션 및 전문 플래너 배정 상담 서비스를 제공합니다.

## 3. 가격 및 렌탈료 고지
모든 렌탈료 및 프로모션 혜택은 본사 및 금융사 제휴 기준에 따르며, 구체적인 계약 조건은 최종 계약서 체결 시 확정됩니다.`,
};

export async function getLegalDoc(docId: "privacy_policy" | "terms_of_service"): Promise<LegalDoc> {
  const docRef = firestore.collection("legal_docs").doc(docId);
  const snap = await docRef.get();

  if (snap.exists) {
    const data = snap.data() as Omit<LegalDoc, "docId">;
    return { docId, ...data };
  }

  // 초기 시드 주입
  const initial = docId === "privacy_policy" ? DEFAULT_PRIVACY_POLICY : DEFAULT_TERMS_OF_SERVICE;
  await docRef.set(initial);
  return { docId, ...initial };
}

export async function updateLegalDoc(
  docId: "privacy_policy" | "terms_of_service",
  contentMd: string,
  effectiveDate: string,
  updatedBy: string
): Promise<LegalDoc> {
  const docRef = firestore.collection("legal_docs").doc(docId);
  const current = await getLegalDoc(docId);

  // 이전 버전 불변 백업 (history 서브컬렉션)
  const historyRef = docRef.collection("history").doc(String(current.version));
  await historyRef.set({
    version: current.version,
    contentMd: current.contentMd,
    effectiveDate: current.effectiveDate,
    archivedAt: new Date().toISOString(),
    updatedBy: current.updatedBy,
  });

  const nextVersion = current.version + 1;
  const updated: Omit<LegalDoc, "docId"> = {
    title: current.title,
    contentMd,
    version: nextVersion,
    effectiveDate,
    updatedAt: new Date().toISOString(),
    updatedBy,
  };

  await docRef.set(updated);
  return { docId, ...updated };
}

export async function listLegalDocHistory(
  docId: "privacy_policy" | "terms_of_service"
): Promise<LegalDocHistoryItem[]> {
  const docRef = firestore.collection("legal_docs").doc(docId);
  const snap = await docRef.collection("history").orderBy("version", "desc").get();
  return snap.docs.map((d) => d.data() as LegalDocHistoryItem);
}

export const legalDocs = {
  getLegalDoc,
  updateLegalDoc,
  listLegalDocHistory,
};

export default legalDocs;
