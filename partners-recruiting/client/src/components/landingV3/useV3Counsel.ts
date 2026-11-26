import { useRef, useState } from "react";
import { PRIVACY_CONSENT_VERSION } from "@shared/privacyConsent";
import { trpc } from "@/lib/trpc";
import { track as trackEvent } from "@/lib/track";
import { gaLead } from "@/lib/ga4";

export interface V3CounselForm {
  name: string; p1: string; p2: string; p3: string; interests: string[]; memo: string; agree: boolean; company: string;
}

export const V3_NOTE_PREFIX = "[v3 정수기 랜딩]";

/** 샘플 isPossibleSubmit() 그대로: 이름 · 가운데 3자리 이상 · 끝 4자리 · 필수 동의 */
export function canSubmitV3(f: V3CounselForm): boolean {
  return f.name !== "" && f.p2.length >= 3 && f.p3.length >= 4 && f.agree;
}

/**
 * 접수: 샘플의 /api/counsel(cowaymall 게시판 중계) 대신 이 앱의 public.submitConsultation.
 * kind "rental" → 고객 렌탈 상담(source home_tour) 으로 저장되고, 관심상품·메모는 관리자 '접수 정보'에 보인다.
 */
export function buildV3Payload(f: V3CounselForm, attribution: Record<string, unknown>, idempotencyKey: string) {
  const memo = f.memo.trim();
  return {
    ...attribution,
    name: f.name.trim(),
    phone: `${f.p1}-${f.p2}-${f.p3}`,
    preferredTime: "빠른 연락 희망",
    preferredContactMethod: "전화" as const,
    consent: true as const,
    consentVersion: PRIVACY_CONSENT_VERSION,
    idempotencyKey,
    kind: "rental" as const,
    interestCategories: f.interests.length ? f.interests : ["미선택"],
    note: `${V3_NOTE_PREFIX}${memo ? ` ${memo}` : ""}`.slice(0, 120),
    ...(f.company.trim() ? { website: f.company.trim() } : {}),
  };
}

/** csPhone: 관리자 사업자 정보의 고객센터 번호(v1·v2 와 같은 출처). 비어 있으면 번호 안내 없이 */
export function useV3Counsel(attribution: Record<string, unknown>, csPhone = "") {
  const keyRef = useRef<string>(crypto.randomUUID());
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState("");
  const mutation = trpc.public.submitConsultation.useMutation({
    onSuccess: () => {
      gaLead();
      trackEvent("apply_submit", "landing_v3");
      keyRef.current = crypto.randomUUID();
      setMessage("");
      setDone(true);
    },
    onError: (err: any) => {
      const contact = csPhone ? `하거나 ${csPhone} 로 연락 주세요.` : "해 주세요.";
      setMessage(`${err?.message || "접수에 실패했습니다."} 잠시 후 다시 시도${contact}`);
    },
  });
  const submit = (f: V3CounselForm) => {
    if (!canSubmitV3(f) || mutation.isPending) return;
    setMessage("");
    mutation.mutate(buildV3Payload(f, attribution, keyRef.current) as any);
  };
  const reset = () => { setDone(false); setMessage(""); };
  return { submit, reset, done, message, pending: mutation.isPending };
}
