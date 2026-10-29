import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { CreditCard, CheckCircle2, AlertCircle, RefreshCw, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";

const SUPPORTED_BANKS = [
  "국민은행", "신한은행", "우리은행", "하나은행", "농협은행",
  "기업은행", "카카오뱅크", "토스뱅크", "케이뱅크", "SC제일은행", "우체국", "기타"
] as const;

export function PartnerBankAccountCard({ token }: { token: string }) {
  const [bankName, setBankName] = useState<string>("국민은행");
  const [accountHolder, setAccountHolder] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [isEditing, setIsEditing] = useState(false);

  const accountQuery = trpc.partnerPortal.getBankAccount.useQuery(
    { token },
    { enabled: Boolean(token) }
  );

  const saveMutation = trpc.partnerPortal.saveBankAccount.useMutation({
    onSuccess: () => {
      toast.success("정산 계좌가 승인 대기로 등록되었습니다.");
      setIsEditing(false);
      setAccountHolder("");
      setAccountNumber("");
      accountQuery.refetch();
    },
    onError: (err) => {
      toast.error(err.message || "계좌 등록에 실패했습니다.");
    },
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (accountHolder.trim().length < 2) {
      toast.error("예금주명을 2자 이상 입력해주세요.");
      return;
    }
    const clean = accountNumber.replace(/[^0-9-]/g, "");
    if (clean.replace(/[^0-9]/g, "").length < 8) {
      toast.error("계좌번호를 8자리 이상 입력해주세요.");
      return;
    }
    saveMutation.mutate({
      token,
      bankName: bankName as any,
      accountHolder: accountHolder.trim(),
      accountNumber: clean,
    });
  };

  const registered = accountQuery.data?.isRegistered;
  const pending = (accountQuery.data as any)?.pending;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-emerald-700" />
          <h3 className="font-semibold text-slate-800 text-base">수수료 정산 계좌</h3>
        </div>
        {accountQuery.isFetching && <RefreshCw className="w-4 h-4 animate-spin text-slate-400" />}
      </div>

      {pending && (
        <div className="mb-3 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-between text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            <div>
              <span className="font-semibold">
                {registered ? "변경 승인 대기 중" : "등록 승인 대기 중"}
              </span>
              <p className="font-mono text-amber-950 mt-0.5">
                {pending.bankName} {pending.maskedAccount}
              </p>
            </div>
          </div>
          <span className="text-[11px] text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
            대표 승인 후 적용
          </span>
        </div>
      )}

      {registered && !isEditing ? (
        <div className="space-y-3">
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-emerald-800">사용 중인 정산 계좌</span>
              <p className="text-sm font-bold text-emerald-950 mt-0.5">
                {accountQuery.data?.bankName} {accountQuery.data?.maskedAccount}
              </p>
            </div>
            <div className="flex items-center gap-1 text-xs text-emerald-700 font-medium">
              <CheckCircle2 className="w-4 h-4" />
              <span>암호화 보관 중</span>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsEditing(true)}
            className="w-full text-xs text-slate-600"
          >
            계좌 정보 변경
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-3">
          {!registered && !pending && (
            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2 text-xs text-amber-800">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>정산 수수료 입금을 위해 본인 명의의 계좌번호를 등록해주세요. 계좌번호는 AES-256으로 안전하게 암호화됩니다.</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <select
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {SUPPORTED_BANKS.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="예금주명 (2~20자)"
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <input
              type="text"
              placeholder="계좌번호 (숫자 또는 -)"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <div className="flex gap-2">
            {registered && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(false)}
                className="flex-1 text-xs"
              >
                취소
              </Button>
            )}
            <Button
              type="submit"
              size="sm"
              disabled={saveMutation.isPending}
              className="flex-1 text-xs bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              {saveMutation.isPending ? "저장 중..." : "정산 계좌 등록"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
