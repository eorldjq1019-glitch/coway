import React from "react";
import { SettlementBoard } from "./SettlementBoard";
import { RewardApprovalQueue } from "./RewardApprovalQueue";
import { RewardAdjustmentsPanel } from "./RewardAdjustmentsPanel";

export function SettlementSection(props: React.ComponentProps<typeof SettlementBoard>) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      <RewardApprovalQueue />
      <RewardAdjustmentsPanel />
      <SettlementBoard {...props} />
    </div>
  );
}
