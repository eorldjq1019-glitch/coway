import { extractLeadSource } from "@/lib/leadSource";
import { STORE_TEXT } from "./storeTexts";
import { TermMonths, CareType } from "@shared/pricing";

export interface ConsultFormValues {
  name: string;
  phone: string;
  note?: string;
  consent: boolean;
  marketingConsent?: boolean;
  interestCategories?: string[];
  website?: string;
}

export interface ConsultValidationResult {
  ok: boolean;
  errors: Partial<Record<keyof ConsultFormValues, string>>;
}

const CATEGORY_SLUG_REGEX = /^[a-z0-9-]{2,40}$/;
const NAME_REGEX = /^[가-힣a-zA-Z\s]{1,20}$/;
const PHONE_REGEX = /^01[016789]-?\d{3,4}-?\d{4}$/;
const REFERRAL_REGEX = /^[A-Z0-9_-]{1,32}$/;

/**
 * 상담 신청 폼 유효성 검증
 */
export function validateConsultForm(values: ConsultFormValues): ConsultValidationResult {
  const errors: Partial<Record<keyof ConsultFormValues, string>> = {};

  const cleanName = values.name ? values.name.trim() : "";
  if (!cleanName || !NAME_REGEX.test(cleanName)) {
    errors.name = STORE_TEXT.nameError;
  }

  const cleanPhone = values.phone ? values.phone.trim() : "";
  if (!cleanPhone || !PHONE_REGEX.test(cleanPhone)) {
    errors.phone = STORE_TEXT.phoneError;
  }

  if (values.note && values.note.length > 40) {
    errors.note = STORE_TEXT.noteError;
  }

  if (values.consent !== true) {
    errors.consent = STORE_TEXT.privacyError;
  }

  if (values.interestCategories && values.interestCategories.length > 0) {
    if (values.interestCategories.length > 5) {
      errors.interestCategories = STORE_TEXT.interestError;
    } else {
      const allValid = values.interestCategories.every((slug) => CATEGORY_SLUG_REGEX.test(slug));
      if (!allValid) {
        errors.interestCategories = STORE_TEXT.interestError;
      }
    }
  }

  return {
    ok: Object.keys(errors).length === 0,
    errors,
  };
}

export interface BuildStorePayloadParams {
  values: ConsultFormValues;
  intent?: "consult" | "apply" | "purchase";
  items?: Array<{ productId: string; variantId?: string; term?: TermMonths; careType?: CareType }>;
  monthlyTotal?: number;
  path?: string;
  referralCode?: string;
  unknownPriceCount?: number;
  idempotencyKey?: string;
}

export function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * 상담 신청 폼의 고유 지문 생성 (전화 숫자·이름 trim·제품 ID 정렬·관심 분야 정렬)
 */
export function consultFingerprint(
  values: { name?: string; phone?: string; interestCategories?: string[] },
  items?: Array<{ productId: string; [key: string]: any }>
): string {
  const phone = (values.phone || "").replace(/\D/g, "");
  const name = (values.name || "").trim();
  const prodIds = (items || [])
    .map((i) => i.productId)
    .filter(Boolean)
    .slice()
    .sort()
    .join(",");
  const categories = (values.interestCategories || []).slice().sort().join(",");
  return `${phone}|${name}|${prodIds}|${categories}`;
}

/**
 * 이전 지문과 같으면 이전 키 재사용, 다르면 새 키 생성
 */
export function nextConsultKey(
  prev: { key: string; fp: string } | null,
  fp: string,
  uuid: () => string = generateUuid
): string {
  if (prev && prev.fp === fp) {
    return prev.key;
  }
  return uuid();
}

/**
 * consultations.create API 페이로드 생성
 */
export function buildStorePayload({
  values,
  intent = "consult",
  items = [],
  monthlyTotal = 0,
  path = "/",
  referralCode,
  unknownPriceCount,
  idempotencyKey,
}: BuildStorePayloadParams) {
  const cleanRef = referralCode ? referralCode.trim().toUpperCase() : undefined;
  const validRef = cleanRef && REFERRAL_REGEX.test(cleanRef) ? cleanRef : undefined;

  const payload: Record<string, any> = {
    idempotencyKey: idempotencyKey || generateUuid(),
    name: values.name.trim(),
    phone: values.phone.trim(),
    preferredAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    timezone: "Asia/Seoul",
    planJson: {
      productIds: items.map((i) => i.productId).filter(Boolean),
      monthlyTotal: Math.round(monthlyTotal || 0),
      items,
      interestCategories: values.interestCategories || [],
      preferredTimeUnset: true,
      ...(typeof unknownPriceCount === "number" ? { unknownPriceCount } : {}),
    },
    contactPreference: {
      mode: "call",
      channels: ["sms"],
      note: values.note ? values.note.slice(0, 40) : "",
    },
    source: {
      ...extractLeadSource("form"),
      channel: "store",
      intent,
      path,
    },
    intakeIntent: intent,
    consent: true as const,
    marketingConsent: Boolean(values.marketingConsent),
    website: values.website || "",
  };

  if (validRef) {
    payload.referralCode = validRef;
  }

  return payload;
}

/**
 * 오류 객체로부터 사용자 안내 문구 반환
 */
export function consultErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const code = (err as any)?.data?.code || (err as any)?.code;
  if (code === "TOO_MANY_REQUESTS" || msg.includes("TOO_MANY_REQUESTS")) {
    return STORE_TEXT.rateLimitNotice;
  }
  return STORE_TEXT.generalError;
}
