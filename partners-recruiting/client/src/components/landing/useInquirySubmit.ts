import { useState, useMemo, useRef } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { getAttribution } from "@/lib/attribution";
import { gaLead } from "@/lib/ga4";
import { track as trackEvent } from "@/lib/track";
import {
  buildInquiryPayload,
  type RawInquiryForm,
} from "./inquiryPayload";

export function useInquirySubmit() {
  const [, setLocation] = useLocation();
  const attribution = useMemo(() => getAttribution(), []);

  // 훅이 마운트될 때 uuid 생성. 성공했을 때만 새로 만든다.
  const keyRef = useRef<string>(crypto.randomUUID());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mutation = trpc.public.submitConsultation.useMutation({
    onSuccess: (result: any) => {
      gaLead();
      trackEvent("apply_submit", "landing_sheet");
      keyRef.current = crypto.randomUUID();
      setErrorMessage(null);

      if ("isExisting" in result && result.isExisting) {
        setLocation("/apply/complete?state=existing");
        return;
      }
      const query = new URLSearchParams({
        token: result.completionToken || "",
        customer: result.customerToken || "",
      });
      setLocation(`/apply/complete?${query.toString()}`);
    },
    onError: (error: any) => {
      setErrorMessage(error.message || "신청을 접수하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    },
  });

  const submit = (form: RawInquiryForm) => {
    setErrorMessage(null);
    const payload = buildInquiryPayload(form, attribution, keyRef.current);
    mutation.mutate(payload as any);
  };

  return {
    submit,
    isPending: mutation.isPending,
    errorMessage,
    clearError: () => setErrorMessage(null),
    idempotencyKey: keyRef.current,
  };
}
