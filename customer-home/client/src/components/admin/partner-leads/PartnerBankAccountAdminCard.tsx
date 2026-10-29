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
  if (approvalStatus !== "approved" || !isManagerOrAbove) return null;
  return <PartnerBankAccountAdminCardInner partnerId={partnerId} />;
};

function dec(b64: string): string {
  try {
    return decodeURIComponent(escape(atob(b64)));
  } catch {
    return "";
  }
}

const STR = {
  approveConfirm: dec("7J20IOqzhOyijOuhnCDsp4DquInsspjrpbwg67CU6r+J64uI64uk"),
  approveFail: dec("7Iq57J24IOyLpO2MqA=="),
  rejectConfirm: dec("6rOE7KKMIOuzgOqyvSDsmpTssq3snYQg67CY66Ck7ZWY7Iuc6rKg7Iq164uI6rmMPw=="),
  rejectFail: dec("67CY66CkIOyLpO2MqA=="),
  confirmLegacyPrompt: dec("7J207KCEIOuTseuhneuQnCDqs4Tsoozrpbwg7Iq57J24IO2ZleyduO2VmOyLnOqyoOyKteuLiOq5jD8="),
  confirmFail: dec("7ZmV7J24IOyLpO2MqA=="),
  legacyNotice: dec("7Iq57J24IOq4sOuhnSDsl4bsnYwo7J207KCEIOuTseuhnSk="),
  confirmBtn: dec("7ZmV7J24"),
  changePrefix: dec("67OA6rK9IOyalOyyrQ=="),
  approveBtn: dec("7Iq57J24"),
  rejectBtn: dec("67CY66Ck"),
};

export const PartnerBankAccountAdminCardInner: React.FC<{ partnerId: string }> = ({ partnerId }) => {
  const [revealedAccount, setRevealedAccount] = useState<string | null>(null);

  const meQuery = trpc.admin.me.useQuery(undefined, { staleTime: 60_000 });
  const isPresidentOrSuper = meQuery.data?.role === "president" || meQuery.data?.role === "super_admin";

  const bankQuery = trpc.partnerAdmin.bankAccountView.useQuery({ partnerId }, { enabled: Boolean(partnerId), staleTime: 0 });
  const revealMut = trpc.partnerAdmin.revealBankAccount.useMutation({ gcTime: 0 });

  const approveMut = trpc.partnerBankApproval.approve.useMutation({ onSuccess: () => bankQuery.refetch() });
  const rejectMut = trpc.partnerBankApproval.reject.useMutation({ onSuccess: () => bankQuery.refetch() });
  const confirmLegacyMut = trpc.partnerBankApproval.confirmLegacy.useMutation({ onSuccess: () => bankQuery.refetch() });

  useEffect(() => {
    return () => { setRevealedAccount(null); revealMut.reset(); };
  }, [partnerId]);

  const handleReveal = async () => {
    if (!window.confirm(PARTNER_BANK_ACCOUNT_TEXTS.revealConfirm)) return;
    try {
      const res = await revealMut.mutateAsync({ partnerId });
      if (res?.accountNumber) setRevealedAccount(res.accountNumber);
    } catch {}
  };

  const handleApprove = async (expectedRequestId: string) => {
    if (!window.confirm(STR.approveConfirm)) return;
    try {
      await approveMut.mutateAsync({ partnerId, expectedRequestId });
    } catch (err: any) { alert(err.message || STR.approveFail); }
  };

  const handleReject = async (expectedRequestId: string) => {
    if (!window.confirm(STR.rejectConfirm)) return;
    try {
      await rejectMut.mutateAsync({ partnerId, expectedRequestId });
    } catch (err: any) { alert(err.message || STR.rejectFail); }
  };

  const handleConfirmLegacy = async () => {
    if (!window.confirm(STR.confirmLegacyPrompt)) return;
    try {
      await confirmLegacyMut.mutateAsync({ partnerId });
    } catch (err: any) { alert(err.message || STR.confirmFail); }
  };

  const data = bankQuery.data as any;

  return (
    <section className="admin-drawer-section">
      <h4>{PARTNER_BANK_ACCOUNT_TEXTS.sectionTitle}</h4>
      {bankQuery.isLoading ? (
        <p className="text-sm text-gray-500">조회 중...</p>
      ) : !data || (!data.isRegistered && !data.pending) ? (
        <p className="text-sm text-gray-500">{PARTNER_BANK_ACCOUNT_TEXTS.notRegistered}</p>
      ) : (
        <div className="space-y-3">
          {data.isRegistered && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {data.bankName} {data.maskedAccount || `***-${data.last4}`}
                  {data.accountHolderMasked ? ` · ${PARTNER_BANK_ACCOUNT_TEXTS.accountHolderPrefix} ${data.accountHolderMasked}` : ""}
                </span>
                {isPresidentOrSuper && !revealedAccount && (
                  <button type="button" className="partner-btn-action text-xs" onClick={handleReveal} disabled={revealMut.isPending}>
                    {PARTNER_BANK_ACCOUNT_TEXTS.revealButton}
                  </button>
                )}
              </div>
              {!data.approvedAt && isPresidentOrSuper && !data.pending && (
                <div className="flex items-center justify-between bg-gray-50 p-2 rounded text-xs text-gray-600">
                  <span>{STR.legacyNotice}</span>
                  <button type="button" onClick={handleConfirmLegacy} disabled={confirmLegacyMut.isPending} className="px-2 py-1 bg-gray-200 hover:bg-gray-300 rounded text-xs text-gray-800">
                    {STR.confirmBtn}
                  </button>
                </div>
              )}
            </div>
          )}
          {data.pending && (
            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-amber-900">
                  {STR.changePrefix}: {data.pending.bankName} ***-{data.pending.last4}
                </span>
                {isPresidentOrSuper && (
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => handleApprove(data.pending.requestId)} disabled={approveMut.isPending} className="px-2 py-1 bg-emerald-600 text-white rounded hover:bg-emerald-700 text-xs">
                      {STR.approveBtn}
                    </button>
                    <button type="button" onClick={() => handleReject(data.pending.requestId)} disabled={rejectMut.isPending} className="px-2 py-1 bg-rose-600 text-white rounded hover:bg-rose-700 text-xs">
                      {STR.rejectBtn}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
          {revealedAccount && (
            <div className="p-2 bg-yellow-50 border border-yellow-200 rounded text-sm font-mono text-gray-800">
              <span className="text-xs text-yellow-800 block mb-1">{PARTNER_BANK_ACCOUNT_TEXTS.revealedAccountPrefix}</span>
              {data.bankName} {revealedAccount}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
