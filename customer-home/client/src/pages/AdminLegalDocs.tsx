import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import { trpc } from "../lib/trpc.js";
import { miniMarkdown } from "../lib/miniMarkdown.js";
import { fmtKst } from "@/lib/adminDate";
import { ShieldCheck, FileText, Save, History, Eye, Edit3, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import AdminShell from "./AdminShell";
import { hasLegalDocPlaceholders } from "../../../shared/legalPlaceholders.js";
import { ymdKst } from "@shared/kst";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { legalAuthorLabel } from "@/lib/legalAuthorLabel";
export { hasLegalDocPlaceholders };

type DocType = "privacy_policy" | "terms_of_service";

export function AdminLegalDocs() {
  const [activeDoc, setActiveDoc] = useState<DocType>("privacy_policy");
  const docQuery = trpc.legal.getForAdmin.useQuery({ docId: activeDoc });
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
    const expectedVersion = docQuery.data?.version ?? 1;
    updateMutation.mutate({ docId: activeDoc, contentMd, effectiveDate, expectedVersion });
  };

  return (
    <AdminShell eyebrow="LEGAL POLICIES" title="약관 관리">
      <div className="space-y-6 max-w-5xl mx-auto p-4 md:p-6 text-[var(--admin-text-main)] font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--admin-card-border)] pb-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[var(--admin-accent-text)]" />
            법적 고지 및 약관 관리
          </h2>
          <p className="text-xs text-[var(--admin-text-muted)] mt-1">개인정보처리방침 및 이용약관 개정 시 이전 버전은 수정할 수 없게 그대로 보관됩니다.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPreviewMode(!previewMode)} className="border-[var(--admin-card-border)] bg-[var(--admin-card)] text-[var(--admin-text-main)] text-xs">
            {previewMode ? <Edit3 className="w-3.5 h-3.5 mr-1.5" /> : <Eye className="w-3.5 h-3.5 mr-1.5" />}
            {previewMode ? "편집 모드" : "미리보기"}
          </Button>
          <Button size="sm" onClick={handleSave} disabled={updateMutation.isPending || hasPlaceholders} className="bg-[var(--admin-accent)] hover:opacity-90 text-xs text-[var(--admin-on-accent)] disabled:opacity-50">
            <Save className="w-3.5 h-3.5 mr-1.5" />
            개정 저장 (v{(docQuery.data?.version ?? 1) + 1})
          </Button>
        </div>
      </div>

      {/* 탭 전환 */}
      <div className="flex gap-2 border-b border-[var(--admin-card-border)]">
        <button
          onClick={() => setActiveDoc("privacy_policy")}
          className={`pb-2.5 px-4 text-xs font-semibold border-b-2 transition-colors ${
            activeDoc === "privacy_policy"
              ? "border-[var(--admin-accent)] text-[var(--admin-accent-text)]"
              : "border-transparent text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 inline mr-1.5" />
          개인정보처리방침
        </button>
        <button
          onClick={() => setActiveDoc("terms_of_service")}
          className={`pb-2.5 px-4 text-xs font-semibold border-b-2 transition-colors ${
            activeDoc === "terms_of_service"
              ? "border-[var(--admin-accent)] text-[var(--admin-accent-text)]"
              : "border-transparent text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
          }`}
        >
          <FileText className="w-3.5 h-3.5 inline mr-1.5" />
          서비스 이용약관
        </button>
      </div>

      {/* 설정 메타 바 */}
      <div className="flex flex-wrap items-center gap-4 bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-3.5 rounded-xl border border-[var(--admin-card-border)] text-xs">
        <div>
          <span className="text-[var(--admin-text-muted)] mr-2">현재 버전:</span>
          <span className="font-mono bg-[var(--admin-card-border)] px-2 py-0.5 rounded text-[var(--admin-text-main)]">v{docQuery.data?.version ?? 1}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[var(--admin-text-muted)]">시행일자:</span>
          <input
            type="date"
            value={effectiveDate}
            onChange={(e) => setEffectiveDate(e.target.value)}
            className="bg-[var(--admin-card)] border border-[var(--admin-card-border)] rounded px-2 py-1 text-[var(--admin-text-main)] text-xs"
          />
        </div>
        {hasPlaceholders && (
          <span className="px-2.5 py-1 rounded bg-[var(--admin-warning-soft)] border border-[var(--admin-warning-border)] text-[var(--admin-warning-text)] font-semibold text-[11px] flex items-center gap-1.5 ml-auto">
            <AlertTriangle className="w-3.5 h-3.5 text-[var(--admin-warning-text)]" />
            자리표시자 잔존 (공개 시 준비 중 표시 및 개정 불가)
          </span>
        )}
      </div>

      {/* 편집 영역 또는 미리보기 */}
      <div className="rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_40%,transparent)] p-4 min-h-[400px]">
        {previewMode ? (
          <div
            className="legal-prose max-w-none text-[var(--admin-text-main)] leading-relaxed text-sm space-y-4"
            dangerouslySetInnerHTML={{ __html: miniMarkdown(contentMd) }}
          />
        ) : (
          <textarea
            value={contentMd}
            onChange={(e) => setContentMd(e.target.value)}
            rows={16}
            placeholder="마크다운 형식으로 약관 내용을 입력하세요 (# 제목, - 목록, **굵게** 지원)"
            className="w-full bg-[var(--admin-card)] border border-[var(--admin-card-border)] rounded-lg p-3 text-xs text-[var(--admin-text-main)] font-mono focus:outline-none focus:border-[var(--admin-accent)] leading-relaxed"
          />
        )}
      </div>

      {/* 과거 이력 목록 */}
      <div className="rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_40%,transparent)] p-4">
        <h4 className="text-xs font-semibold text-[var(--admin-text-muted)] flex items-center gap-1.5 mb-3">
          <History className="w-3.5 h-3.5 text-[var(--admin-accent-text)]" />
          과거 버전 이력 아카이브 ({historyQuery.data?.length ?? 0}건)
        </h4>
        <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
          {(historyQuery.data || []).map((h) => (
            <div key={h.version} className="flex items-center justify-between p-2 rounded bg-[var(--admin-card)] text-[var(--admin-text-muted)]">
              <span className="font-mono text-[var(--admin-text-main)]">v{h.version} (시행: {h.effectiveDate})</span>
              <span className="text-[11px] text-[var(--admin-text-muted)]">보관일: {fmtKst(h.archivedAt, { year: "numeric", month: "2-digit", day: "2-digit" })} · 작성 {legalAuthorLabel(h.updatedBy)}</span>
              {h.contentMd && (
                <button type="button" onClick={() => { setContentMd(h.contentMd); toast.success(ADMIN_STATE_TEXT.legalLoadedHint); }} className="text-[11px] px-2 py-0.5 rounded border border-[var(--admin-card-border)] text-[var(--admin-accent-text)]">
                  {ADMIN_STATE_TEXT.legalLoadVersion}
                </button>
              )}
            </div>
          ))}
          {(!historyQuery.data || historyQuery.data.length === 0) && (
            <p className="text-[11px] text-[var(--admin-text-muted)]">아직 등록된 과거 개정 이력이 없습니다.</p>
          )}
        </div>
      </div>

      {/* 버전 증가 확인 모달 */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="bg-[var(--admin-card)] border border-[var(--admin-card-border)] rounded-xl p-6 max-w-md w-full shadow-md space-y-4">
            <h3 className="text-base font-bold text-[var(--admin-text-main)]">약관 개정 및 버전 증가 확인</h3>
            <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
              현재 버전(v{docQuery.data?.version ?? 1})의 내용이 history 서브컬렉션에 영구 보존되며, 새로운 버전(v{(docQuery.data?.version ?? 1) + 1})이 <strong>{effectiveDate}</strong>부로 시행 고지됩니다. 계속하시겠습니까?
            </p>
            {effectiveDate > ymdKst() && (
              <p className="text-[11px] text-[var(--admin-warning-text)]">{ADMIN_STATE_TEXT.legalFutureWarn}</p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setShowConfirm(false)} className="text-xs text-[var(--admin-text-muted)]">
                취소
              </Button>
              <Button size="sm" onClick={confirmSave} disabled={updateMutation.isPending} className="bg-[var(--admin-accent)] hover:opacity-90 text-xs text-[var(--admin-on-accent)]">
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
