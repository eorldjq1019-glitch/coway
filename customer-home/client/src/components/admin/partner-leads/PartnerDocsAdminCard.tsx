// @vitest-environment jsdom
import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { FileText, CheckCircle2, XCircle, ExternalLink, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFlag } from "@/contexts/FlagContext";

const DOC_TYPES = [
  { value: "id_card", label: "신분증" },
  { value: "bank_book", label: "통장 사본" },
  { value: "tax_registration", label: "사업자등록증" },
] as const;

const STATUS_LABELS: Record<string, string> = {
  submitted: "확인 중",
  approved: "확인 완료",
  rejected: "반려",
};

export function PartnerDocsAdminCard({
  partnerId,
  isManagerOrAbove,
}: {
  partnerId: string;
  isManagerOrAbove?: boolean;
}) {
  const [rejectingDocId, setRejectingDocId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const docsOn = useFlag("partner_doc_upload"); // FLAGGATE1F: 서버가 꺼짐이면 조회를 403 으로 막으므로 화면도 숨기고 부르지 않는다

  const docsQuery = trpc.partnerAdmin.partnerDocsView.useQuery(
    { partnerId },
    { enabled: Boolean(partnerId && isManagerOrAbove && docsOn), retry: false }
  );

  const reviewMutation = trpc.partnerAdmin.reviewPartnerDoc.useMutation({
    onSuccess: (_, vars) => {
      toast.success(vars.status === "approved" ? "서류 확인이 완료되었습니다." : "서류가 반려되었습니다.");
      setRejectingDocId(null);
      setRejectionReason("");
      docsQuery.refetch();
    },
    onError: (err) => { toast.error(err.message || "심사 처리에 실패했습니다."); },
  });

  if (!isManagerOrAbove || !docsOn) return null;

  const docs = docsQuery.data ?? [];

  return (
    <div className="admin-drawer-section">
      <div className="flex items-center justify-between mb-3">
        <h4 className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
          <FileText size={16} className="text-emerald-700" />
          <span>제출 서류 심사</span>
        </h4>
        {docsQuery.isFetching && <RefreshCw size={14} className="animate-spin text-slate-400" />}
      </div>

      {docsQuery.isLoading ? (
        <p className="text-xs text-slate-400 py-3">서류 목록을 불러오는 중입니다...</p>
      ) : docs.length === 0 ? (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500 text-center">
          제출된 서류가 없습니다.
        </div>
      ) : (
        <div className="space-y-3">
          {docs.map((doc: any) => {
            const typeLabel = DOC_TYPES.find((d) => d.value === doc.docType)?.label || doc.docType;
            const dateStr = doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleDateString("ko-KR") : "-";
            const statusText = STATUS_LABELS[doc.status] || doc.status;
            const badgeClass =
              doc.status === "approved"
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : doc.status === "rejected"
                ? "bg-rose-50 text-rose-700 border-rose-200"
                : "bg-amber-50 text-amber-700 border-amber-200";

            return (
              <div key={doc.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800">{typeLabel}</span>
                    <span className="text-slate-400 text-[11px]">{dateStr}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${badgeClass}`}>
                    {statusText}
                  </span>
                </div>

                {doc.status === "rejected" && doc.rejectionReason && (
                  <p className="text-[11px] text-rose-600 bg-rose-50/50 p-1.5 rounded border border-rose-100">
                    반려 사유: {doc.rejectionReason}
                  </p>
                )}

                <div className="flex items-center gap-2 pt-1">
                  {doc.viewUrl ? (
                    <a
                      href={doc.viewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
                    >
                      <ExternalLink size={12} />
                      <span>원본 보기</span>
                    </a>
                  ) : (
                    <span className="text-slate-400 text-[11px]">원본 주소 만료</span>
                  )}

                  <div className="ml-auto flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={reviewMutation.isPending}
                      onClick={() =>
                        reviewMutation.mutate({
                          partnerId,
                          docId: doc.id,
                          status: "approved",
                        })
                      }
                      className="h-6 px-2 text-[11px] border-emerald-600 text-emerald-700 hover:bg-emerald-50"
                    >
                      <CheckCircle2 size={12} className="mr-1" />
                      확인 완료
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={reviewMutation.isPending}
                      onClick={() => {
                        if (rejectingDocId === doc.id) {
                          setRejectingDocId(null);
                        } else {
                          setRejectingDocId(doc.id);
                          setRejectionReason("");
                        }
                      }}
                      className="h-6 px-2 text-[11px] border-rose-400 text-rose-600 hover:bg-rose-50"
                    >
                      <XCircle size={12} className="mr-1" />
                      반려
                    </Button>
                  </div>
                </div>

                {rejectingDocId === doc.id && (
                  <div className="mt-2 p-2 bg-white border border-rose-200 rounded space-y-2">
                    <input
                      type="text"
                      placeholder="반려 사유 입력 (1~200자 필수)"
                      value={rejectionReason}
                      maxLength={200}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      className="w-full px-2 py-1 text-xs border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-rose-500"
                    />
                    <div className="flex justify-end gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setRejectingDocId(null)}
                        className="h-6 px-2 text-[11px]"
                      >
                        취소
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={!rejectionReason.trim() || reviewMutation.isPending}
                        onClick={() =>
                          reviewMutation.mutate({
                            partnerId,
                            docId: doc.id,
                            status: "rejected",
                            rejectionReason: rejectionReason.trim(),
                          })
                        }
                        className="h-6 px-2 text-[11px] bg-rose-600 hover:bg-rose-700 text-white"
                      >
                        반려 확정
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
