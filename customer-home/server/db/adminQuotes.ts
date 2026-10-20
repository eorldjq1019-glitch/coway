import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "./collections.js";
import { computeRentalQuote } from "../../shared/rentalQuote.js";
import { GlobalPricingRules, DEFAULT_PRICING_RULES } from "../../shared/pricing.js";
import { getNextConsultationQuoteNumber } from "./counters.js";
import { captureServerError } from "../_core/monitoring.js";

export interface AdminManualDiscountInput {
  kind: "tradeIn" | "rerent";
  monthlyAmount: number;
  months: number;
  note: string;
}

export interface SaveAdminQuoteInput {
  consultationId: string;
  productId: string;
  term: 36 | 60 | 72 | 84 | 108;
  careType: "visit" | "self";
  cardIssuer?: string;
  cardTier?: number;
  bundleCount?: number;
  simultaneous?: boolean;
  prepayMonths?: 12 | 24 | 36;
  isBusiness?: boolean;
  manualDiscount?: AdminManualDiscountInput;
}

export async function saveAdminQuote(
  input: SaveAdminQuoteInput,
  actor: string
): Promise<{ quoteId: string; quoteNumber: number; quoteRevision: number; monthlyFee: number; monthlyAfterCard: number }> {
  // 1. 전역 가격 규칙 조회
  let rules: GlobalPricingRules = DEFAULT_PRICING_RULES;
  try {
    const rDoc = await firestore.collection("systemConfigs").doc("pricing_rules").get();
    if (rDoc.exists) rules = { ...DEFAULT_PRICING_RULES, ...(rDoc.data() as any) };
  } catch (e) {
    captureServerError(e, { stage: "adminQuotes.pricingRules" });
  }

  // 2. 수동 할인 상한 검증 (타사보상/재렌탈)
  if (input.manualDiscount) {
    const maxAllowed = rules.manualDiscountMax ?? 15000;
    if (input.manualDiscount.monthlyAmount > maxAllowed) {
      throw new Error(`수동 할인 금액은 최대 ${maxAllowed.toLocaleString()}원까지 설정 가능합니다 (팀장 승인 필요).`);
    }
    if (!input.manualDiscount.note || !input.manualDiscount.note.trim()) {
      throw new Error("수동 할인 적용 시 사유 입력은 필수입니다.");
    }
    if (!input.manualDiscount.months || input.manualDiscount.months <= 0) {
      throw new Error("수동 할인 적용 개월 수를 올바르게 입력해주세요.");
    }
  }

  // 3. 제품 가격표 조회
  const pDoc = await firestore.collection("products").doc(input.productId).get();
  const pData = pDoc.data() as any;
  const priceTable = pData?.priceTable;

  // 4. 견적 산출
  const quoteResult = computeRentalQuote({
    priceTable,
    rules,
    term: input.term,
    careType: input.careType,
    cardIssuer: input.cardIssuer,
    cardTier: input.cardTier,
    bundleCount: input.bundleCount,
    simultaneous: input.simultaneous,
    prepayMonths: input.prepayMonths,
    isBusiness: input.isBusiness,
    manualDiscount: input.manualDiscount,
  });

  if (!quoteResult) {
    throw new Error("해당 조건의 렌탈 요금을 계산할 수 없습니다.");
  }

  // Firestore 직렬화 가능한 필드만 추출 (함수 클로저인 penaltyAt 등 배제)
  const serializableResult = JSON.parse(JSON.stringify(quoteResult));

  // 5. 서브컬렉션 quotes 번호 채번 (counters 트랜잭션 사용)
  const leadRef = firestore.collection(CONSULTATIONS).doc(input.consultationId);
  const quotesCol = leadRef.collection("quotes");
  const quoteNumber = await getNextConsultationQuoteNumber(input.consultationId);
  const quoteDocId = String(quoteNumber);

  const now = new Date();
  const quoteData = {
    quoteNumber,
    productId: input.productId,
    productName: pData?.name || input.productId,
    term: input.term,
    careType: input.careType,
    cardIssuer: input.cardIssuer || null,
    cardTier: input.cardTier || 0,
    bundleCount: input.bundleCount || 1,
    simultaneous: Boolean(input.simultaneous),
    prepayMonths: input.prepayMonths || 0,
    isBusiness: Boolean(input.isBusiness),
    manualDiscount: input.manualDiscount || null,
    result: serializableResult,
    actor,
    createdAt: Timestamp.fromDate(now),
    validUntil: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString(),
  };

  let nextRevision = 1;
  await firestore.runTransaction(async (tx) => {
    const leadSnap = await tx.get(leadRef);
    const curRev = leadSnap.exists ? Number(leadSnap.data()?.quoteRevision) || 0 : 0;
    nextRevision = curRev + 1;
    const quoteDataWithRev = { ...quoteData, quoteRevision: nextRevision };

    tx.set(quotesCol.doc(quoteDocId), quoteDataWithRev);
    tx.set(leadRef.collection("estimates").doc("latest"), quoteDataWithRev);
    tx.set(
      leadRef,
      {
        quoteSnapshot: {
          ...serializableResult,
          rulesVersion: rules.version || 1,
          priceTableVersion: priceTable?.version || 1,
          channel: quoteResult.channelUsed,
          items: [{ productId: input.productId, name: pData?.name || input.productId, qty: 1, term: input.term, careType: input.careType }],
        },
        quoteRevision: nextRevision,
        quoteOutdated: false,
        updatedAt: Timestamp.fromDate(now),
      },
      { merge: true }
    );
  });

  // 7. WORM 감사로그
  await firestore.collection("auditLogs").add({
    action: "consultation.quote_saved",
    actor,
    consultationId: input.consultationId,
    detail: `상담 [${input.consultationId}] 견적 #${quoteNumber} rev.${nextRevision} 저장 (월 ${quoteResult.monthlyFee.toLocaleString()}원, 수동할인: ${input.manualDiscount ? `${input.manualDiscount.monthlyAmount}원` : "없음"})`,
    timestamp: Timestamp.fromDate(now),
  });

  return {
    quoteId: quoteDocId,
    quoteNumber,
    quoteRevision: nextRevision,
    monthlyFee: quoteResult.monthlyFee,
    monthlyAfterCard: quoteResult.monthlyAfterCard,
  };
}

export async function listAdminQuotes(consultationId: string): Promise<any[]> {
  const snap = await firestore
    .collection(CONSULTATIONS)
    .doc(consultationId)
    .collection("quotes")
    .orderBy("createdAt", "desc")
    .get();
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      quoteNumber: data.quoteNumber,
      quoteRevision: data.quoteRevision ?? data.quoteNumber ?? 1,
      productId: data.productId,
      productName: data.productName,
      term: data.term,
      careType: data.careType,
      cardIssuer: data.cardIssuer,
      cardTier: data.cardTier,
      bundleCount: data.bundleCount,
      simultaneous: data.simultaneous,
      prepayMonths: data.prepayMonths,
      isBusiness: data.isBusiness,
      manualDiscount: data.manualDiscount,
      result: data.result,
      actor: data.actor,
      createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : data.createdAt,
      validUntil: data.validUntil,
    };
  });
}
