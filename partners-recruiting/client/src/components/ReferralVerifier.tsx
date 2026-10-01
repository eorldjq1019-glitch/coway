import { useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { getAttribution, verifyPendingReferral } from "@/lib/attribution";

export function ReferralVerifier(): null {
  const utils = trpc.useUtils();
  const calledRef = useRef(false);

  useEffect(() => {
    if (calledRef.current) return;
    calledRef.current = true;
    // 라우트가 늦게 렌더돼도 URL 의 코드가 후보로 저장된 뒤 검증하도록 먼저 부른다(첫 방문에서 바로 검증).
    getAttribution();
    void verifyPendingReferral((code) =>
      utils.public.validateReferral
        .fetch({ code })
        .then((r) => r.status)
        .catch(() => "unknown")
    );
  }, [utils]);

  return null;
}
