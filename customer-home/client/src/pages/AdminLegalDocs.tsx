import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import { trpc } from "../lib/trpc.js";
import { miniMarkdown } from "../lib/miniMarkdown.js";
import { fmtKst } from "@/lib/adminDate";
import { ShieldCheck, FileText, Save, History, Eye, Edit3, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import AdminShell from "./AdminShell";
import { hasLegalDocPlaceholders } from "../../../shared/legalPlaceholders.js";
export { hasLegalDocPlaceholders };

type DocType = "privacy_policy" | "terms_of_service";

export function AdminLegalDocs() {
  const [activeDoc, setActiveDoc] = useState<DocType>("privacy_policy");
  const docQuery = trpc.legal.get.useQuery({ docId: activeDoc });
  const [contentMd, setContentMd] = useState(docQuery.data?.contentMd || "");
  const [effectiveDate, setEffectiveDate] = useState(docQuery.data?.effectiveDate || "");
  const [showConfirm, setShowConfirm] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const historyQuery = trpc.legal.listVersions.useQuery({ docId: activeDoc });
  const updateMutation = trpc.legal.update.useMutation({
    onSuccess: () => {
      setShowConfirm(false);
      docQuery.refetch();
      historyQuery.refetch();
      toast.success("약관이 성공적으로 개정되었으며 새 버전이 발행되었습니다.");
    },
    onError: (err) => toast.error(`저장 실패: ${err.message}`),
  });

  useEffect(() => {
    if (docQuery.data) {
      setContentMd(docQuery.data.contentMd);
      setEffectiveDate(docQuery.data.effectiveDate);
    }
  }, [docQuery.data, activeDoc]);

  const hasPlaceholders = hasLegalDocPlaceholders(contentMd);

  const handleSave = () => {
    if (!contentMd.trim() || !effectiveDate) return toast.error("내용과 시행일자를 모두 입력해주세요.");
    if (hasPlaceholders) return toast.error("자리표시자({{...}})를 모두 실제 정보로 수정한 뒤 저장해주세요.");
    setShowConfirm(true);
  };

  const confirmSave = () => {
    updateMutation.mutate({ docId: activeDoc, contentMd, effectiveDate });
  };

  return (
    <AdminShell eyebrow="LEGAL POLICIES" title="약관 관리">
      <div className="space-y-6 max-w-5xl mx-auto p-4 md:p-6 text-slate-100 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-cyan-400" />
            법적 고지 및 약관 관리
          </h2>
          <p className="text-xs text-slate-400 mt-1">개인정보처리방침 및 이용약관 개정 시 이전 버전은 WORM 규격으로 불변 보관됩니다.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPreviewMode(!previewMode)} className="border-slate-700 bg-slate-800/80 text-xs">
            {previewMode ? <Edit3 className="w-3.5 h-3.5 mr-1.5" /> : <Eye className="w-3.5 h-3.5 mr-1.5" />}
            {previewMode ? "편집 모드" : "미리보기"}
          </Button>
          <Button size="sm" onClick={handleSave} disabled={updateMutation.isPending || hasPlaceholders} className="bg-cyan-600 hover:bg-cyan-500 text-xs text-white disabled:opacity-50">
            <Save className="w-3.5 h-3.5 mr-1.5" />
            개정 저장 (v{(docQuery.data?.version ?? 1) + 1})
          </Button>
        </div>
      </div>

      {/* 탭 전환 */}
      <div className="flex gap-2 border-b border-slate-800">
        <button
          onClick={() => setActiveDoc("privacy_policy")}
          className={`pb-2.5 px-4 text-xs font-semibold border-b-2 transition-colors ${
            activeDoc === "privacy_policy"
              ? "border-cyan-400 text-cyan-300"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 inline mr-1.5" />
          개인정보처리방침
        </button>
        <button
          onClick={() => setActiveDoc("terms_of_service")}
          className={`pb-2.5 px-4 text-xs font-semibold border-b-2 transition-colors ${
            activeDoc === "terms_of_service"
              ? "border-cyan-400 text-cyan-300"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <FileText className="w-3.5 h-3.5 inline mr-1.5" />
          서비스 이용약관
        </button>
      </div>

      {/* 설정 메타 바 */}
      <div className="flex flex-wrap items-center gap-4 bg-slate-900/60 p-3.5 rounded-xl border border-slate-800 text-xs">
        <div>
          <span className="text-slate-400 mr-2">현재 버전:</span>
          <span className="font-mono bg-slate-800 px-2 py-0.5 rounded text-cyan-300">v{docQuery.data?.version ?? 1}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">시행일자:</span>
          <input
            type="date"
            value={effectiveDate}
            onChange={(e) => setEffectiveDate(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200 text-xs"
          />
        </div>
        {hasPlaceholders && (
          <span className="px-2.5 py-1 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-semibold text-[11px] flex items-center gap-1.5 ml-auto">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            자리표시자 잔존 (공개 시 준비 중 표시 및 개정 불가)
          </span>
        )}
      </div>

      {/* 편집 영역 또는 미리보기 */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 min-h-[400px]">
        {previewMode ? (
          <div
            className="prose prose-invert max-w-none text-slate-300 leading-relaxed text-sm space-y-4"
            dangerouslySetInnerHTML={{ __html: miniMarkdown(contentMd) }}
          />
        ) : (
          <textarea
            value={contentMd}
            onChange={(e) => setContentMd(e.target.value)}
            rows={16}
            placeholder="마크다운 형식으로 약관 내용을 입력하세요 (# 제목, - 목록, **굵게** 지원)"
            className="w-full bg-slate-950/80 border border-slate-800 rounded-lg p-3 text-xs text-slate-200 font-mono focus:outline-none focus:border-cyan-500 leading-relaxed"
          />
        )}
      </div>

      {/* 과거 이력 목록 */}
      <div className="rounded-xl border border-slate-800/80 bg-slate-950/40 p-4">
        <h4 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 mb-3">
          <History className="w-3.5 h-3.5 text-cyan-400" />
          과거 버전 이력 아카이브 ({historyQuery.data?.length ?? 0}건)
        </h4>
        <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
          {(historyQuery.data || []).map((h) => (
            <div key={h.version} className="flex items-center justify-between p-2 rounded bg-slate-900/60 text-slate-400">
              <span className="font-mono text-slate-200">v{h.version} (시행: {h.effectiveDate})</span>
              <span className="text-[11px] text-slate-500">보관일: {fmtKst(h.archivedAt, { year: "numeric", month: "2-digit", day: "2-digit" })} by {h.updatedBy}</span>
            </div>
          ))}
          {(!historyQuery.data || historyQuery.data.length === 0) && (
            <p className="text-[11px] text-slate-500">아직 등록된 과거 개정 이력이 없습니다.</p>
          )}
        </div>
      </div>

      {/* 버전 증가 확인 모달 */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-white">약관 개정 및 버전 증가 확인</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              현재 버전(v{docQuery.data?.version ?? 1})의 내용이 history 서브컬렉션에 영구 보존되며, 새로운 버전(v{(docQuery.data?.version ?? 1) + 1})이 <strong>{effectiveDate}</strong>부로 시행 고지됩니다. 계속하시겠습니까?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setShowConfirm(false)} className="text-xs text-slate-400">
                취소
              </Button>
              <Button size="sm" onClick={confirmSave} disabled={updateMutation.isPending} className="bg-cyan-600 hover:bg-cyan-500 text-xs text-white">
                확인 및 개정 완료
              </Button>
            </div>
          </div>
        </div>
      )}
      </div>
    </AdminShell>
  );
}

export default AdminLegalDocs;
