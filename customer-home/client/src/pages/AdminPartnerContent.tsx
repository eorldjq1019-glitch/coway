import { useState } from "react";
import { BookOpenCheck, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import AdminShell from "./AdminShell";
import "./AdminPartnerContent.css";

const types = ["education", "resource", "notice", "event", "region", "product", "comparison", "faq", "testimonial"] as const;
const labels: Record<(typeof types)[number], string> = {
  education: "교육", resource: "자료", notice: "공지", event: "일정", region: "지역", product: "제품", comparison: "비교", faq: "FAQ", testimonial: "후기",
};

function ContentScreen() {
  const [type, setType] = useState<(typeof types)[number]>("education");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState({ title: "", summary: "", url: "", region: "", category: "", question: "", answer: "", sortOrder: 0, name: "", role: "", quote: "", asOf: "", consentDate: "" });
  const update = (k: string, v: any) => setForm((p) => ({ ...p, [k]: v }));

  const list = trpc.partnerAdmin.content.useQuery({ type });
  const utils = trpc.useUtils();

  const resetForm = () => {
    setSelectedId(null);
    setForm({ title: "", summary: "", url: "", region: "", category: "", question: "", answer: "", sortOrder: 0, name: "", role: "", quote: "", asOf: "", consentDate: "" });
  };

  const handleSelect = (item: any) => {
    setSelectedId(item.id);
    setForm({
      title: item.title || "", summary: item.summary || "", url: item.resourceUrl || "", region: item.region || "",
      category: item.category || "", question: item.question || "", answer: item.answer || item.body || "",
      sortOrder: item.sortOrder ?? 0, name: item.name || "", role: item.role || "", quote: item.quote || "", asOf: item.asOf || "",
      consentDate: item.consentRecordedAt ? new Date(item.consentRecordedAt).toISOString().slice(0, 10) : "",
    });
  };

  const save = trpc.partnerAdmin.upsertContent.useMutation({
    onSuccess: () => {
      resetForm(); utils.partnerAdmin.content.invalidate({ type });
      toast.success(selectedId ? "콘텐츠를 수정했습니다." : "콘텐츠를 등록했습니다.");
    },
    onError: (e) => toast.error(e.message),
  });

  const handleSave = () => {
    const mainTitle = form.title.trim() || (type === "faq" ? form.question.trim() : `${form.name.trim()} 후기`);
    if (!mainTitle) return;
    save.mutate({
      id: selectedId || undefined, contentType: type, title: mainTitle,
      summary: form.summary.trim() || undefined, body: (type === "faq" ? form.answer.trim() : form.summary.trim()) || undefined,
      resourceUrl: form.url.trim() || undefined, region: form.region.trim() || undefined,
      category: form.category.trim() || undefined, question: form.question.trim() || undefined,
      answer: form.answer.trim() || undefined, sortOrder: form.sortOrder, name: form.name.trim() || undefined,
      role: form.role.trim() || undefined, quote: form.quote.trim() || undefined, asOf: form.asOf.trim() || undefined,
      consentRecordedAt: form.consentDate ? new Date(form.consentDate) : undefined, published: true,
    });
  };

  return (
    <div className="partner-content-page">
      <div className="content-type-tabs">
        {types.map((item) => (
          <button type="button" className={type === item ? "active" : ""} onClick={() => { setType(item); resetForm(); }} key={item}>
            {labels[item]}
          </button>
        ))}
      </div>

      <div className="ops-two-columns">
        <section className="admin-section content-create">
          <div className="ops-section-heading">
            <Plus size={17} />
            <div>
              <h2>{labels[type]} {selectedId ? "수정" : "등록"}</h2>
              <p>{selectedId ? "선택된 항목을 수정합니다." : "공개 노출은 저장과 동시에 적용됩니다."}</p>
            </div>
            {selectedId && <button type="button" onClick={resetForm} style={{ marginLeft: "auto", fontSize: "11px" }}><X size={14} /> 신규</button>}
          </div>
          {type === "faq" ? (
            <>
              <label>카테고리<input value={form.category} onChange={(e) => update("category", e.target.value)} placeholder="활동지원, 정산 등" /></label>
              <label>질문<input value={form.question} onChange={(e) => { update("question", e.target.value); if (!form.title) update("title", e.target.value); }} placeholder="FAQ 질문 내용" /></label>
              <label>답변<textarea value={form.answer} onChange={(e) => update("answer", e.target.value)} placeholder="FAQ 상세 답변" /></label>
              <label>표시 순서<input type="number" value={form.sortOrder} onChange={(e) => update("sortOrder", Number(e.target.value))} /></label>
            </>
          ) : type === "testimonial" ? (
            <>
              <label>파트너 이름<input value={form.name} onChange={(e) => { update("name", e.target.value); if (!form.title) update("title", `${e.target.value} 후기`); }} placeholder="예: 김*수" /></label>
              <label>역할 / 수식어<input value={form.role} onChange={(e) => update("role", e.target.value)} placeholder="예: 직장인 파트너" /></label>
              <label>후기 본문<textarea value={form.quote} onChange={(e) => update("quote", e.target.value)} placeholder="활동 경험 후기" /></label>
              <label>기준월<input value={form.asOf} onChange={(e) => update("asOf", e.target.value)} placeholder="예: 2026-09" /></label>
              <label>
                후기 게재 동의 확인일 <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>(미입력 시 저장은 되나 공개 API 제외)</span>
                <input type="date" value={form.consentDate} onChange={(e) => update("consentDate", e.target.value)} />
              </label>
            </>
          ) : (
            <>
              <label>제목<input value={form.title} onChange={(e) => update("title", e.target.value)} placeholder="콘텐츠 제목" /></label>
              <label>요약<textarea value={form.summary} onChange={(e) => update("summary", e.target.value)} placeholder="사용자에게 보여 줄 설명" /></label>
              {["resource", "product", "comparison"].includes(type) && <label>연결 URL<input value={form.url} onChange={(e) => update("url", e.target.value)} placeholder="https://" /></label>}
              {type === "region" && <label>지역<input value={form.region} onChange={(e) => update("region", e.target.value)} placeholder="예: 서울 강남" /></label>}
            </>
          )}
          <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
            <button type="button" disabled={save.isPending} onClick={handleSave} style={{ flex: 1 }}>
              <Save size={15} /> {save.isPending ? "저장 중" : selectedId ? "수정 완료" : "공개 등록"}
            </button>
            {selectedId && (
              <button
                type="button"
                disabled={save.isPending}
                onClick={() => {
                  if (save.isPending) return;
                  if (!window.confirm("공개 상태를 비공개로 전환하시겠습니까?")) return;
                  const currentTitle = form.title.trim() || (type === "faq" ? form.question.trim() : `${form.name.trim()} 후기`) || "콘텐츠";
                  save.mutate({ id: selectedId, contentType: type, title: currentTitle, published: false });
                }}
                style={{ background: "var(--admin-danger)", color: "#fff" }}
              >
                <Trash2 size={15} /> 비공개 처리
              </button>
            )}
          </div>
        </section>

        <section className="admin-section">
          <div className="ops-section-heading">
            <BookOpenCheck size={17} />
            <div><h2>등록된 {labels[type]}</h2><p>클릭하여 수정하거나 비공개 처리할 수 있습니다.</p></div>
          </div>
          <div className="content-admin-list">
            {list.isLoading ? (
              <ExperienceState kind="loading" title="콘텐츠를 불러오고 있어요." description="등록된 공개 자료를 확인하는 중입니다." className="admin-state-inline" />
            ) : list.isError ? (
              <ExperienceState kind="error" title="콘텐츠를 불러오지 못했어요." description="다시 시도해 주세요." actionLabel={ADMIN_STATE_TEXT.retry} onAction={() => list.refetch()} className="admin-state-inline" />
            ) : list.data && list.data.length > 0 ? (
              list.data.map((item: any) => (
                <article key={item.id} onClick={() => handleSelect(item)} style={{ cursor: "pointer", border: selectedId === item.id ? "1.5px solid var(--admin-accent)" : undefined }}>
                  <strong>{item.title || item.question || item.name}</strong>
                  <p>{item.quote || item.answer || item.summary || item.body || "내용 없음"}</p>
                  <small>
                    {item.published ? "공개 중" : "비공개"}
                    {item.contentType === "testimonial" ? (item.consentRecordedAt ? " · 동의 확인" : " · 동의 미확인(공개제외)") : ""}
                    {item.category ? ` · ${item.category}` : item.region ? ` · ${item.region}` : ""}
                  </small>
                </article>
              ))
            ) : (
              <ExperienceState kind="empty" title={`등록된 ${labels[type]}가 없습니다.`} description="왼쪽 폼에서 첫 콘텐츠를 등록해 보세요." className="admin-state-inline" />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export function AdminPartnerContentContent() {
  return <ContentScreen />;
}

export function AdminPartnerContentPage() {
  return (
    <AdminShell eyebrow="PARTNERS CONTENT" title="세컨드잡 콘텐츠 스튜디오">
      <AdminPartnerContentContent />
    </AdminShell>
  );
}

export { AdminPartnerContentContent as AdminPartnerContent };
export default AdminPartnerContentPage;

