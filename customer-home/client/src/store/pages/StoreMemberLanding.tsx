import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRoute } from "wouter";
import { trpc } from "@/lib/trpc";
import { saveReferralCode, clearReferralCode } from "@/hooks/useReferralAttribution";
import { memberBandState, MemberBandResult } from "../storePageLogic";
import { STORE_HOME_TITLE } from "@shared/storeTitles";
import { StoreLayout } from "../StoreLayout";
import { StoreHomeContent } from "../StoreHomeContent";
import { STORE_TEXT } from "../storeTexts";
import { useStoreTitle } from "../useStoreTitle";

export function StoreMemberLanding() {
  useStoreTitle(STORE_HOME_TITLE);
  const [, params] = useRoute("/m/:code");
  const code = params?.code ? params.code.trim().toUpperCase() : "";

  const [bandResult, setBandResult] = useState<MemberBandResult | null>(null);
  const [portalTarget, setPortalTarget] = useState<Element | null>(null);

  const query = trpc.products.validateReferralCode.useQuery(
    { code },
    { enabled: Boolean(code), retry: false, staleTime: 300000 }
  );

  useEffect(() => {
    if (typeof document !== "undefined") {
      const el = document.querySelector('aside[aria-label="Referral Banner"]');
      if (el) setPortalTarget(el);
    }
  }, []);

  useEffect(() => {
    if (query.isSuccess && query.data) {
      const state = memberBandState(query.data);
      setBandResult(state);
      if (state.state === "valid") {
        saveReferralCode(state.code);
      } else if (state.state === "invalid") {
        clearReferralCode();
      }
    } else if (query.isError) {
      setBandResult(memberBandState(query.error));
    }
  }, [query.isSuccess, query.isError, query.data, query.error]);

  const isValid = bandResult?.state === "valid";

  return (
    <StoreLayout>
      {isValid && portalTarget
        ? createPortal(
            <span className="font-medium text-foreground text-xs">
              {STORE_TEXT.managerBanner(bandResult.partnerName)}
            </span>,
            portalTarget
          )
        : null}
      <StoreHomeContent />
    </StoreLayout>
  );
}

export default StoreMemberLanding;
