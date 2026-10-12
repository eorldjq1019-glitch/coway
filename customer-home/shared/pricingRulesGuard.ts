import { z } from "zod";
import { GlobalPricingRules, GlobalPricingRulesSchema } from "./pricing.js";

const MAX_KRW = 10_000_000;

function checkIntKrw(name: string, val: unknown, errors: string[]) {
  if (val === undefined || val === null || typeof val !== "number" || Number.isNaN(val)) {
    errors.push(`${name}이(가) 비어 있습니다`);
    return;
  }
  if (!Number.isFinite(val) || !Number.isInteger(val) || val < 0 || val > MAX_KRW) {
    errors.push(`${name}은(는) 0원 이상 1천만 원 이하의 정수여야 합니다`);
  }
}

function checkRate(name: string, val: unknown, errors: string[]) {
  if (val === undefined || val === null || typeof val !== "number" || Number.isNaN(val)) {
    errors.push(`${name}이(가) 비어 있습니다`);
    return;
  }
  if (!Number.isFinite(val) || val < 0 || val > 100) {
    errors.push(`${name}은(는) 0 이상 100 이하의 비율이어야 합니다`);
  }
}

function checkRangeInt(name: string, val: unknown, min: number, max: number, errors: string[]) {
  if (val === undefined || val === null || typeof val !== "number" || Number.isNaN(val)) {
    errors.push(`${name}이(가) 비어 있습니다`);
    return;
  }
  if (!Number.isFinite(val) || !Number.isInteger(val) || val < min || val > max) {
    errors.push(`${name}은(는) ${min} 이상 ${max} 이하의 정수여야 합니다`);
  }
}

export function validatePricingRules(r: GlobalPricingRules): string[] {
  const errors: string[] = [];
  if (!r) {
    errors.push("가격 규칙이 비어 있습니다");
    return errors;
  }

  checkIntKrw("자동이체 할인", r.autoDebitDiscount, errors);
  checkIntKrw("등록비", r.registrationFee, errors);
  if (r.manualDiscountMax !== undefined) checkIntKrw("수기할인 상한", r.manualDiscountMax, errors);
  checkRangeInt("등록비 분납 횟수", r.registrationInstallments, 1, 60, errors);

  if (r.bundle) {
    checkRate("신규 결합할인율", r.bundle.newRate, errors);
    checkRate("재렌탈 결합할인율", r.bundle.rerentRate, errors);
    checkRate("동시구매 결합할인율", r.bundle.simultaneousRate, errors);
    checkRate("동시구매 재렌탈 결합할인율", r.bundle.simultaneousRerentRate, errors);
  } else {
    errors.push("결합할인 설정이 비어 있습니다");
  }

  if (r.penalty) {
    checkRate("정수기군 위약금율", r.penalty.purifierGroupRate, errors);
    checkRate("매트리스군 위약금율", r.penalty.mattressGroupRate, errors);
  } else {
    errors.push("위약금율 설정이 비어 있습니다");
  }

  if (r.prepay) {
    for (const [k, v] of Object.entries(r.prepay)) checkRate(`선납 할인율 (${k}개월)`, v, errors);
  }
  if (r.business) {
    for (const [k, v] of Object.entries(r.business)) checkRate(`사업자 할인율 (${k}개월)`, v, errors);
  }
  if (r.totalTermMap) {
    for (const [k, v] of Object.entries(r.totalTermMap)) checkRangeInt(`총 계약기간 매핑 (${k}개월)`, v, 1, 120, errors);
  }

  return errors;
}

export const GlobalPricingRulesSaveSchema = GlobalPricingRulesSchema.superRefine((r, ctx) => {
  for (const m of validatePricingRules(r)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: m });
});

export interface RuleDiffItem {
  label: string;
  before: string;
  after: string;
}

const formatKrw = (v?: number) => (v === undefined || Number.isNaN(v) ? "미설정" : `${v.toLocaleString()}원`);
const formatRate = (v?: number) => (v === undefined || Number.isNaN(v) ? "미설정" : `${v}%`);
const formatCount = (v?: number, unit = "") => (v === undefined || Number.isNaN(v) ? "미설정" : `${v}${unit}`);

export function diffPricingRules(prev: GlobalPricingRules | null, next: GlobalPricingRules): RuleDiffItem[] {
  const diffs: RuleDiffItem[] = [];
  const compare = (label: string, beforeVal: string, afterVal: string, changed: boolean) => {
    if (prev === null) diffs.push({ label, before: "없음", after: afterVal });
    else if (changed) diffs.push({ label, before: beforeVal, after: afterVal });
  };

  compare("자동이체 할인", formatKrw(prev?.autoDebitDiscount), formatKrw(next.autoDebitDiscount), prev?.autoDebitDiscount !== next.autoDebitDiscount);
  compare("등록비", formatKrw(prev?.registrationFee), formatKrw(next.registrationFee), prev?.registrationFee !== next.registrationFee);
  compare("등록비 분납 횟수", formatCount(prev?.registrationInstallments, "회"), formatCount(next.registrationInstallments, "회"), prev?.registrationInstallments !== next.registrationInstallments);
  if (next.manualDiscountMax !== undefined || prev?.manualDiscountMax !== undefined) {
    compare("수기할인 상한", formatKrw(prev?.manualDiscountMax), formatKrw(next.manualDiscountMax), prev?.manualDiscountMax !== next.manualDiscountMax);
  }
  compare("신규 결합할인율", formatRate(prev?.bundle?.newRate), formatRate(next.bundle?.newRate), prev?.bundle?.newRate !== next.bundle?.newRate);
  compare("재렌탈 결합할인율", formatRate(prev?.bundle?.rerentRate), formatRate(next.bundle?.rerentRate), prev?.bundle?.rerentRate !== next.bundle?.rerentRate);
  compare("동시구매 결합할인율", formatRate(prev?.bundle?.simultaneousRate), formatRate(next.bundle?.simultaneousRate), prev?.bundle?.simultaneousRate !== next.bundle?.simultaneousRate);
  compare("동시구매 재렌탈 결합할인율", formatRate(prev?.bundle?.simultaneousRerentRate), formatRate(next.bundle?.simultaneousRerentRate), prev?.bundle?.simultaneousRerentRate !== next.bundle?.simultaneousRerentRate);
  compare("정수기군 위약금율", formatRate(prev?.penalty?.purifierGroupRate), formatRate(next.penalty?.purifierGroupRate), prev?.penalty?.purifierGroupRate !== next.penalty?.purifierGroupRate);
  compare("매트리스군 위약금율", formatRate(prev?.penalty?.mattressGroupRate), formatRate(next.penalty?.mattressGroupRate), prev?.penalty?.mattressGroupRate !== next.penalty?.mattressGroupRate);

  if (prev?.prepay || next.prepay) {
    const keys = Array.from(new Set([...Object.keys(prev?.prepay ?? {}), ...Object.keys(next.prepay ?? {})]));
    for (const k of keys) {
      const pVal = prev?.prepay?.[k as unknown as keyof typeof prev.prepay];
      const nVal = next.prepay?.[k as unknown as keyof typeof next.prepay];
      compare(`선납 할인율 (${k}개월)`, formatRate(pVal), formatRate(nVal), pVal !== nVal);
    }
  }

  if (prev?.business || next.business) {
    const keys = Array.from(new Set([...Object.keys(prev?.business ?? {}), ...Object.keys(next.business ?? {})]));
    for (const k of keys) {
      const pVal = prev?.business?.[k as unknown as keyof typeof prev.business];
      const nVal = next.business?.[k as unknown as keyof typeof next.business];
      compare(`사업자 할인율 (${k}개월)`, formatRate(pVal), formatRate(nVal), pVal !== nVal);
    }
  }

  const prevCardsJson = JSON.stringify(prev?.cards ?? []);
  const nextCardsJson = JSON.stringify(next.cards ?? []);
  if (prev === null) {
    diffs.push({ label: "제휴카드 설정", before: "없음", after: `${next.cards?.length ?? 0}개` });
  } else if (prevCardsJson !== nextCardsJson) {
    diffs.push({ label: "제휴카드 설정", before: `이전 ${prev.cards?.length ?? 0}개`, after: `${next.cards?.length ?? 0}개` });
  }

  return diffs;
}

export const PRICING_DIALOG_TEXT = {
  dialogTitle: "가격 규칙을 저장할까요?",
  dialogDesc: "저장하면 고객 견적에 바로 반영됩니다. 아래 바뀐 값을 확인하세요.",
  colItem: "항목",
  colBefore: "이전",
  colAfter: "변경",
  btnCancel: "취소",
  btnConfirm: "저장하고 고객 견적에 반영",
  btnSaving: "저장 중...",
  noChanges: "바뀐 값이 없습니다.",
  savedSuccess: "전역 가격 규칙 및 제휴카드 설정이 저장되었습니다.",
} as const;
