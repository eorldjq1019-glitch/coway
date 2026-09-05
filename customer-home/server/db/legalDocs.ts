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

import { hasLegalDocPlaceholders } from "../../shared/legalPlaceholders.js";
export { hasLegalDocPlaceholders };

const DEFAULT_PRIVACY_POLICY: Omit<LegalDoc, "docId"> = {
  title: "개인정보처리방침",
  version: 1,
  effectiveDate: "2026-09-01",
  updatedAt: new Date().toISOString(),
  updatedBy: "system_init",
  contentMd: `## 1. 개인정보의 수집 및 처리 목적
코웨이 공식대리점(이하 "회사")는 렌탈 상담 신청, 견적 발송, 코웨이 렌탈 계약 체결 및 접수 대행, 고객 문의 응대를 위해 개인정보를 처리합니다. 만 14세 미만 아동의 개인정보는 수집하지 않습니다.

## 2. 수집하는 개인정보의 항목
- 필수항목: 성명, 전화번호(휴대전화), 설치 장소 주소, 상담 희망 일시, 견적 및 선택 제품 정보
- 자동수집항목: 접속 IP, 쿠키(추천인 식별코드), 서비스 이용 기록

## 3. 개인정보의 제3자 제공
회사는 고객의 동의 하에 다음과 같이 개인정보를 제3자에게 제공합니다.
- 제공받는 자: 코웨이(주)
- 제공 목적: 렌탈 계약 체결, 제품 설치, 라이프케어 서비스 및 사후 관리
- 제공 항목: 성명, 연락처, 설치 주소, 신청 모델, 희망 설치일
- 보유 및 이용 기간: 렌탈 계약 종료 및 법정 보관 기간 만료 시까지

## 4. 개인정보 처리 위탁
회사는 원활한 서비스 제공을 위해 다음과 같이 개인정보 처리 업무를 위탁하고 있습니다.
- 인프라 및 데이터 호스팅: Vercel Inc., Cloudflare Inc., Google LLC (Firebase), Supabase Inc.
- 알림 및 문자 발송: {{SMS_GATEWAY_PROVIDER}}

## 5. 개인정보의 보유 및 이용 기간 (5년 법정 보관)
- 전자상거래 등에서의 소비자보호에 관한 법률 및 방문판매법에 따라 계약 관련 기록은 **5년간 안전 보관**합니다.
- 상담 후 계약 미체결 건: 접수일로부터 {{RETENTION_MONTHS_UNCONTRACTED}}개월 보관 후 파기

## 6. AI 에이전트 등 대리인을 통한 접수 처리 기준
- 수집 경로: AI 에이전트 등 공인된 대리 시스템(API)을 통해 접수되는 상담 요청
- 본인 동의 확인: 접수 즉시 고객 본인에게 확인 링크가 발송되며, 본인의 명시적 동의 확인 후 일반 상담 절차로 정식 이관됩니다.
- 보유 기간: 고객 확인 전 미확인 대리 접수 건은 최대 72시간 동안 안전하게 격리 보관되며, 72시간 내 본인 미확인 시 자동으로 비식별 처리 및 파기됩니다.
- 확인 후 처리: 본인 동의 확인 완료 시 일반 렌탈 상담 접수와 동일하게 5년간 안전하게 보관됩니다.

## 7. 개인정보 보호책임자
- 성명: {{PRIVACY_OFFICER_NAME}}
- 연락처: {{PRIVACY_OFFICER_CONTACT}}`,
};

const DEFAULT_TERMS_OF_SERVICE: Omit<LegalDoc, "docId"> = {
  title: "서비스 이용약관",
  version: 1,
  effectiveDate: "2026-09-01",
  updatedAt: new Date().toISOString(),
  updatedBy: "system_init",
  contentMd: `## 1. 목적
본 약관은 코웨이 공식대리점이 제공하는 온라인 제품 체험, 렌탈 견적 계산 및 상담 예약 서비스의 이용 조건과 절차를 규정함을 목적으로 합니다.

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
