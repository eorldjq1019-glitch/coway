import React, { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { PARTNER_BANK_ACCOUNT_TEXTS } from "./partnerBankAccountTexts";

export interface PartnerBankAccountAdminCardProps {
  partnerId: string;
  isManagerOrAbove: boolean;
  approvalStatus?: "pending" | "approved" | "rejected";
}

export const PartnerBankAccountAdminCard: React.FC<PartnerBankAccountAdminCardProps> = ({
  partnerId,
  isManagerOrAbove,
  approvalStatus,
}) => {
  if (approvalStatus !== "approved" || !isManagerOrAbove) {
    return null;
  }

  return (
    <PartnerBankAccountAdminCardInner
      partnerId={partnerId}
    />
  );
};

export const PartnerBankAccountAdminCardInner: React.FC<{ partnerId: string }> = ({
  partnerId,
}) => {
  const [revealedAccount, setRevealedAccount] = useState<string | null>(null);

  const meQuery = trpc.admin.me.useQuery(undefined, {
    staleTime: 60_000,
  });

  const isPresidentOrSuper =
    meQuery.data?.role === "president" || meQuery.data?.role === "super_admin";

  const bankQuery = trpc.partnerAdmin.bankAccountView.useQuery(
    { partnerId },
    {
      enabled: Boolean(partnerId),
      staleTime: 0,
    }
  );

  const revealMut = trpc.partnerAdmin.revealBankAccount.useMutation({
    gcTime: 0,
  });

  useEffect(() => {
    return () => {
      setRevealedAccount(null);
      revealMut.reset();
    };
  }, [partnerId]);

  const handleReveal = async () => {
    if (!window.confirm(PARTNER_BANK_ACCOUNT_TEXTS.revealConfirm)) {
      return;
    }
    try {
      const res = await revealMut.mutateAsync({ partnerId });
      if (res?.accountNumber) {
        setRevealedAccount(res.accountNumber);
      }
    } catch {
      // toast or console forbidden for plain text bank account errors
    }
  };

  const data = bankQuery.data;

  return (
    <section className="admin-drawer-section partner-bank-account-card">
      <h4>{PARTNER_BANK_ACCOUNT_TEXTS.sectionTitle}</h4>
      {bankQuery.isLoading ? (
        <p className="text-sm text-gray-500">조회 중...</p>
      ) : !data || !data.isRegistered ? (
        <p className="text-sm text-gray-500">{PARTNER_BANK_ACCOUNT_TEXTS.notRegistered}</p>
      ) : (
        <div className="partner-bank-info space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">
              {data.bankName} {data.maskedAccount || `***-${data.last4}`}
              {data.accountHolderMasked
                ? ` · ${PARTNER_BANK_ACCOUNT_TEXTS.accountHolderPrefix} ${data.accountHolderMasked}`
                : ""}
            </span>
            {isPresidentOrSuper && !revealedAccount && (
              <button
                type="button"
                className="partner-btn-action text-xs"
                onClick={handleReveal}
                disabled={revealMut.isPending}
              >
                {PARTNER_BANK_ACCOUNT_TEXTS.revealButton}
              </button>
            )}
          </div>
          {revealedAccount && (
            <div className="p-2 bg-yellow-50 border border-yellow-200 rounded text-sm font-mono text-gray-800">
              <span className="text-xs text-yellow-800 block mb-1">
                {PARTNER_BANK_ACCOUNT_TEXTS.revealedAccountPrefix}
              </span>
              {data.bankName} {revealedAccount}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
