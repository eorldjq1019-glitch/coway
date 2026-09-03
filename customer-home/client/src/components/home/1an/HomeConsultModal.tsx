import React, { useEffect } from "react";
import { ConsultDialog } from "../ConsultDialog";
import { getReferralCode } from "@/lib/referralCookie";
import { track } from "@/lib/track";

export interface HomeConsultModalProps extends React.ComponentProps<typeof ConsultDialog> {}

export function HomeConsultModal(props: HomeConsultModalProps) {
  useEffect(() => {
    if (props.open) {
      track("step", "consult_open", { channel: "modal" });
      if (!props.referralCode) {
        const code = getReferralCode();
        if (code) props.onReferralCodeChange(code);
      }
    }
  }, [props.open, props.referralCode, props.onReferralCodeChange]);

  return <ConsultDialog {...props} />;
}

export default HomeConsultModal;
