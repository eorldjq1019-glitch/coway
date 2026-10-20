import { useState, useMemo } from "react";
import { toast } from "sonner";
import { Plus, Tags } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import AdminShell from "./AdminShell";
import { AdminProtected } from "./AdminAuth";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";
import { LEGACY_SHOWROOM_TEXTS } from "@/lib/legacyShowroomTexts";
import { AdminBulkTagManager } from "@/components/admin/AdminBulkTagManager";
import "./AdminTagManager.css";

export function TagManagerContent({ withoutShell = false }: { withoutShell?: boolean } = {}) {
  const [activeTab, setActiveTab] = useState<"dictionary" | "bulk">("dictionary");
  const [label, setLabel] = useState("");
  const [slug, setSlug] = useState("");
  const utils = trpc.useUtils();

  const tags = trpc.adminOps.tags.useQuery(undefined, { retry: false });
  const productsQuery = trpc.products.adminList.useQuery(undefined, { retry: false });

  const create = trpc.adminOps.createTag.useMutation({
    onSuccess: () => {
      setLabel("");
      setSlug("");
      utils.adminOps.tags.invalidate();
      toast.success("태그가 생성되었습니다.");
    },
    onError: (error) => toast.error(error.message || "요청에 실패했습니다."),
  });

  const update = trpc.adminOps.updateTag.useMutation({
    onSuccess: () => {
      utils.adminOps.tags.invalidate();
      toast.success("태그 상태가 변경되었습니다.");
    },
    onError: (error) => toast.error(error.message || "요청에 실패했습니다."),
  });

  // 태그별 제품 사용 개수 계산
  const allProducts = productsQuery.data ?? [];
  const tagCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of allProducts) {
      if (p.tags) {
        for (const t of p.tags) {
          counts[t] = (counts[t] || 0) + 1;
        }
      }
      if (p.category) {
        counts[p.category] = (counts[p.category] || 0) + 1;
      }
    }
    return counts;
  }, [allProducts]);

  const body = (
    <section className="admin-tags-page">
      <header className="admin-tags-header">
        <div>
          <h1>제품 운영 태그 사전</h1>
          <p>{LEGACY_SHOWROOM_TEXTS.tagManagerDesc}</p>
        </div>
        <Tags size={28} />
      </header>

      {/* 태그 사전 / 제품에 일괄 적용 탭 */}
      <div style={{ display: "flex", gap: "16px", borderBottom: "1px solid var(--admin-card-border)", marginBottom: "20px" }}>
        <button
          type="button"
          onClick={() => setActiveTab("dictionary")}
          className={`pb-2 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === "dictionary"
              ? "border-[var(--admin-accent)] text-[var(--admin-accent-text)] font-bold"
              : "border-transparent text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
          }`}
        >
          태그 사전
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("bulk")}
          className={`pb-2 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === "bulk"
              ? "border-[var(--admin-accent)] text-[var(--admin-accent-text)] font-bold"
              : "border-transparent text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
          }`}
        >
          제품에 일괄 적용
        </button>
      </div>

      {activeTab === "bulk" ? (
        <AdminBulkTagManager tags={tags.data ?? []} />
      ) : (
        <>
          <section className="admin-tags-create">
            <div>
              <strong>새 운영 태그 등록</strong>
              <small>제품 등록 폼에서 선택할 수 있는 표준 태그 키를 정의합니다.</small>
            </div>
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="표시 이름 (예: 반려동물 케어)" />
            <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="고유 키 (예: pet-care)" />
            <Button onClick={() => create.mutate({ label, slug })} disabled={!label.trim() || !slug.trim() || create.isPending}>
              <Plus size={15} className="mr-1" /> 태그 등록
            </Button>
          </section>

          <section className="admin-tags-list">
            {(tags.isError || productsQuery.isError) && (
              <p style={{ fontSize: "11px", color: "var(--admin-danger-text)" }}>{CONFIRM_TEXT.tagLoadFail}</p>
            )}
            {tags.data?.length ? (
              tags.data.map((tag) => {
                const count = tagCounts[tag.slug] || tagCounts[tag.label] || 0;
                return (
                  <div className="admin-tag-row" key={tag.id} data-user-content="true">
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span className="admin-tag-chip" data-user-content="true">{tag.label}</span>
                      <span style={{ fontSize: "11px", fontWeight: 700, color: count > 0 ? "var(--admin-accent-text)" : "var(--admin-text-muted)", background: "var(--admin-card)", padding: "2px 8px", borderRadius: "10px", border: "1px solid var(--admin-card-border)" }}>
                        적용 제품 {count}개
                      </span>
                    </div>
                    <code data-user-content="true">{tag.slug}</code>
                    <span className="admin-tag-state">{tag.active ? "활성" : "비활성"}</span>
                    <Button variant="outline" size="sm" onClick={() => update.mutate({ id: tag.id, active: tag.active ? 0 : 1 })}>
                      {tag.active ? "비활성화" : "활성화"}
                    </Button>
                  </div>
                );
              })
            ) : !tags.isLoading && !tags.isError ? (
              <div className="admin-tags-empty">등록된 태그가 없습니다. 새 운영 태그를 등록해 보세요.</div>
            ) : null}
          </section>
        </>
      )}
    </section>
  );

  if (withoutShell) return body;
  return (
    <AdminShell eyebrow="GOVERNANCE" title="태그 사전">
      {body}
    </AdminShell>
  );
}

export default function AdminTagManager() {
  return (
    <AdminProtected minRole="manager">
      <TagManagerContent />
    </AdminProtected>
  );
}
