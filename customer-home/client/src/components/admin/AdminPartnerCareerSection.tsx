import { useState, useRef } from "react";
import { Plus, Trash2, Save, Upload, Edit3, X } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ASSET_UPLOAD_TEXT, UPLOAD_MAX_BYTES } from "@/lib/assetUploadText";
import { PartnerOnboardingQuestWidget } from "./PartnerOnboardingQuestWidget";
import type { PartnerCareerCard } from "../../../../server/db/partnerFrontendContent";
import "../../pages/AdminPartnerFrontend.css";

export function AdminPartnerCareerSection() {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [alt, setAlt] = useState("");
  const [pretext, setPretext] = useState("");
  const [title, setTitle] = useState("");
  const [story, setStory] = useState("");
  const [tag, setTag] = useState("");
  const [order, setOrder] = useState(0);
  const [enabled, setEnabled] = useState(true);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cards = trpc.partnerAdmin.careerCards.useQuery();
  const utils = trpc.useUtils();

  const upload = trpc.partnerAdmin.uploadImage.useMutation();
  const save = trpc.partnerAdmin.upsertCareerCard.useMutation({
    onSuccess: () => {
      resetForm();
      utils.partnerAdmin.careerCards.invalidate();
      toast.success(editingId ? "커리어 카드가 수정되었습니다." : "커리어 카드가 추가되었습니다.");
    },
    onError: (err: { message: string }) => toast.error(err.message),
  });

  const remove = trpc.partnerAdmin.deleteCareerCard.useMutation({
    onSuccess: () => {
      utils.partnerAdmin.careerCards.invalidate();
      toast.success("커리어 카드가 삭제되었습니다.");
    },
    onError: (err: { message: string }) => toast.error(err.message),
  });

  const resetForm = () => {
    setEditingId(null); setImageUrl(""); setAlt(""); setPretext(""); setTitle(""); setStory(""); setTag(""); setOrder(0); setEnabled(true);
  };

  const handleEdit = (item: PartnerCareerCard) => {
    setEditingId(item.id);
    setImageUrl(item.imageUrl ?? ""); setAlt(item.alt ?? ""); setPretext(item.pretext ?? ""); setTitle(item.title ?? ""); setStory(item.story ?? ""); setTag(item.tag ?? ""); setOrder(item.order ?? 0); setEnabled(item.enabled ?? true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > UPLOAD_MAX_BYTES) {
      toast.error(ASSET_UPLOAD_TEXT.tooLarge);
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = (reader.result as string).split(",")[1] || "";
      try {
        const res = await upload.mutateAsync({
          fileName: file.name,
          mimeType: file.type as "image/jpeg" | "image/png" | "image/webp",
          base64,
          folder: "career-cards",
        });
        setImageUrl(res.url);
        toast.success("이미지가 업로드되었습니다.");
      } catch (err: any) {
        toast.error(err.message || "이미지 업로드 실패");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { toast.error("제목을 입력하세요."); return; }
    save.mutate({ id: editingId || undefined, imageUrl, alt, pretext, title, story, tag, order, enabled });
  };

  return (
    <section className="partner-card-manager">
      {/* 1. 신규 파트너스 첫 14일 Quick-Win 3단계 도전 퀘스트 위젯 */}
      <PartnerOnboardingQuestWidget />

      <div className="partner-section-header">
        <div>
          <h2>세컨드잡 커리어 카드 관리</h2>
          <p>지원자들에게 보여줄 실화 기반 성공 사례와 프로필 카드를 관리합니다.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="partner-card-form">
        <div className="form-row">
          <label>이미지 URL *</label>
          <div className="image-input-group">
            <input type="text" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://... 또는 업로드" />
            <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" style={{ display: "none" }} />
            <button type="button" className="admin-outline" onClick={() => fileInputRef.current?.click()} disabled={upload.isPending}><Upload size={14} /> 업로드</button>
          </div>
        </div>
        <div className="form-grid-2">
          <div className="form-row"><label>대체 텍스트 (Alt)</label><input type="text" value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="예: 30대 주부 파트너" /></div>
          <div className="form-row"><label>카테고리 태그</label><input type="text" value={tag} onChange={(e) => setTag(e.target.value)} placeholder="예: 주부 파트너, 투잡, 1인 창업" /></div>
        </div>
        <div className="form-grid-2">
          <div className="form-row"><label>상단 강조 문구</label><input type="text" value={pretext} onChange={(e) => setPretext(e.target.value)} placeholder="예: 육아하며 월 250만원 달성" /></div>
          <div className="form-row"><label>카드 메인 타이틀 *</label><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 김미영 플래너의 이야기" /></div>
        </div>
        <div className="form-row"><label>성공 스토리 본문</label><textarea value={story} onChange={(e) => setStory(e.target.value)} placeholder="세컨드잡 활동을 통해 변화된 삶의 이야기를 입력하세요." rows={3} /></div>
        <div className="form-actions" style={{ display: "flex", gap: "8px" }}>
          <button type="submit" className="admin-primary" disabled={save.isPending}><Save size={14} /> {editingId ? "수정 저장" : "새 카드 추가"}</button>
          {editingId && <button type="button" className="admin-outline" onClick={resetForm}><X size={14} /> 취소</button>}
        </div>
      </form>

      <div className="partner-card-list">
        {(cards.data ?? []).map((card) => (
          <div key={card.id} className="partner-preview-item" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px", border: "1px solid #e5e7eb", borderRadius: "8px", marginBottom: "8px" }}>
            <div>
              <strong>{card.title}</strong> <small style={{ color: "var(--admin-text-muted)" }}>({card.tag})</small>
              <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--admin-text-main)" }}>{card.pretext}</p>
            </div>
            <div style={{ display: "flex", gap: "6px" }}>
              <button type="button" className="admin-outline" onClick={() => handleEdit(card)}><Edit3 size={13} /></button>
              <button
                type="button"
                className="admin-outline"
                disabled={remove.isPending}
                onClick={() => {
                  if (remove.isPending) return;
                  if (window.confirm(`커리어 카드 "${card.title}" 항목을 정말 삭제하시겠습니까?`)) {
                    remove.mutate({ id: card.id });
                  }
                }}
              >
                <Trash2 size={13} color="var(--admin-danger)" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
