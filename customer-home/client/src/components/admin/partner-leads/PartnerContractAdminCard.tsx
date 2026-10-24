import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { fmtKst } from "@/lib/adminDate";
import {
  PARTNER_CONTRACT_STATUS_LABELS,
  PartnerContractStatus,
  isHttpsUrl,
} from "@shared/partnerContract";
import { FileText, ExternalLink, Copy, Check } from "lucide-react";

export interface PartnerContractAdminCardProps {
  partnerId: string;
  isManagerOrAbove: boolean;
  approvalStatus?: string;
}

export const PartnerContractAdminCard: React.FC<PartnerContractAdminCardProps> = ({
  partnerId,
  isManagerOrAbove,
  approvalStatus,
}) => {
  if (approvalStatus !== "approved" || !isManagerOrAbove) {
    return null;
  }
  return <PartnerContractAdminCardInner partnerId={partnerId} />;
};

export const PartnerContractAdminCardInner: React.FC<{ partnerId: string }> = ({ partnerId }) => {
  const [inputUrl, setInputUrl] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<PartnerContractStatus>("none");
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const contractQuery = trpc.partnerAdmin.contractView.useQuery(
    { partnerId },
    {
      enabled: Boolean(partnerId),
      staleTime: 0,
    }
  );

  const setContractMut = trpc.partnerAdmin.setContract.useMutation({
    onSuccess: () => {
      contractQuery.refetch();
      setErrorMsg(null);
    },
    onError: (err) => {
      setErrorMsg(err.message || "계약 정보 저장에 실패했습니다.");
    },
  });

  const contract = contractQuery.data;

  const handleSaveLink = () => {
    setErrorMsg(null);
    if (!inputUrl || !isHttpsUrl(inputUrl)) {
      setErrorMsg("올바른 https 링크를 입력해주세요.");
      return;
    }
    setContractMut.mutate({
      partnerId,
      status: "sent",
      url: inputUrl,
    });
  };

  const handleStatusChange = (newStatus: PartnerContractStatus) => {
    setSelectedStatus(newStatus);
  };

  const handleSaveStatus = () => {
    setErrorMsg(null);
    setContractMut.mutate({
      partnerId,
      status: selectedStatus,
    });
  };

  const handleCopy = () => {
    if (contract?.url) {
      navigator.clipboard.writeText(contract.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const currentStatus = contract?.status || "none";

  return (
    <section className="admin-drawer-section">
      <div className="flex items-center justify-between mb-3">
        <h4 className="flex items-center gap-1.5 font-semibold text-sm">
          <FileText size={16} /> 전자계약 관리
        </h4>
        <span className={`px-2 py-0.5 text-xs rounded font-medium status-badge status-${currentStatus}`}>
          {PARTNER_CONTRACT_STATUS_LABELS[currentStatus]}
        </span>
      </div>

      {errorMsg && (
        <div className="p-2 mb-3 text-xs text-red-600 bg-red-50 rounded border border-red-200">
          {errorMsg}
        </div>
      )}

      {/* 링크 입력 및 발송 */}
      <div className="space-y-2 mb-3">
        <label className="text-xs font-medium text-gray-600">계약서 서명 링크</label>
        <div className="flex gap-2">
          <input
            type="url"
            placeholder="https://..."
            value={inputUrl}
            onChange={(e) => setInputUrl(e.target.value)}
            className="flex-1 px-2.5 py-1.5 text-xs border rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <button
            type="button"
            onClick={handleSaveLink}
            disabled={setContractMut.isPending}
            className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
          >
            링크 저장(발송 표시)
          </button>
        </div>
      </div>

      {/* 저장된 링크 정보 */}
      {contract?.url && (
        <div className="p-2.5 mb-3 bg-gray-50 border rounded space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-gray-700 font-mono" title={contract.url}>
              {contract.url}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1 px-2 py-1 bg-white border rounded hover:bg-gray-100 text-gray-700 whitespace-nowrap"
            >
              {copied ? <Check size={12} className="text-green-600" /> : <Copy size={12} />}
              {copied ? "복사됨" : "복사"}
            </button>
          </div>
          {contract.sentAt && (
            <div className="text-gray-500 text-[11px]">
              발송일시: {fmtKst(contract.sentAt)}
            </div>
          )}
        </div>
      )}

      {/* 서명 완료 정보 및 서명본 링크 */}
      {contract?.signedAt && (
        <div className="p-2.5 mb-3 bg-green-50 border border-green-200 rounded text-xs space-y-1.5">
          <div className="font-medium text-green-800">서명 완료</div>
          <div className="text-green-700 text-[11px]">
            서명일시: {fmtKst(contract.signedAt)}
          </div>
          {contract.documentUrl && isHttpsUrl(contract.documentUrl) && (
            <a
              href={contract.documentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline mt-1"
            >
              <ExternalLink size={13} /> 서명본 열기
            </a>
          )}
        </div>
      )}

      {/* 수동 상태 변경 (외주 연동 전 대비) */}
      <div className="pt-2 border-t flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-600">상태 변경:</span>
          <select
            value={selectedStatus}
            onChange={(e) => handleStatusChange(e.target.value as PartnerContractStatus)}
            className="px-2 py-1 text-xs border rounded bg-white"
          >
            <option value="none">계약 전</option>
            <option value="sent">서명 대기</option>
            <option value="signed">서명 완료</option>
            <option value="declined">거절</option>
            <option value="expired">만료</option>
          </select>
        </div>
        <button
          type="button"
          onClick={handleSaveStatus}
          disabled={setContractMut.isPending}
          className="px-2.5 py-1 text-xs border rounded bg-gray-50 hover:bg-gray-100 text-gray-700 font-medium"
        >
          저장
        </button>
      </div>
    </section>
  );
};
