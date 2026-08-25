import { useState, useRef } from "react";
import { Plus, Trash2, Save, Upload, Edit3, X } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import type { PartnerCareerCard } from "../../../../server/db/partnerFrontendContent";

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
      <div className="partner-section-header">
        <div>
          <h2>파트너스 커리어 카드 관리</h2>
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
          <div className="form-row"><label>대체 텍스트 (Alt)</label><input type="text" value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="예: 30대 주부 파트너스" /></div>
          <div className="form-row"><label>카테고리 태그</label><input type="text" value={tag} onChange={(e) => setTag(e.target.value)} placeholder="예: 주부 파트너, 투잡, 1인 창업" /></div>
        </div>
        <div className="form-grid-2">
          <div className="form-row"><label>소제목 (Pretext)</label><input type="text" value={pretext} onChange={(e) => setPretext(e.target.value)} placeholder="예: 월 300만원 부수입 실현" /></div>
          <div className="form-row"><label>메인 제목 (Title) *</label><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 아이 돌보며 시작한 코웨이 파트너스" required /></div>
        </div>
        <div className="form-row"><label>스토리 내용 (Story)</label><textarea value={story} onChange={(e) => setStory(e.target.value)} placeholder="경험담 및 활동 팁을 적어주세요..." rows={3} /></div>
        <div className="form-grid-2">
          <div className="form-row"><label>노출 순서 (낮은 숫자 우선)</label><input type="number" value={order} onChange={(e) => setOrder(Number(e.target.value))} /></div>
          <div className="form-row checkbox-row"><label><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> 웹사이트에 즉시 노출</label></div>
        </div>
        <div className="form-actions">
          {editingId && <button type="button" className="admin-outline" onClick={resetForm}><X size={14} /> 취소</button>}
          <button type="submit" className="admin-primary" disabled={save.isPending}><Save size={14} /> {editingId ? "카드 수정 저장" : "새 카드 등록"}</button>
        </div>
      </form>

      <div className="partner-card-list">
        {cards.isLoading ? (
          <ExperienceState kind="loading" title="커리어 카드를 불러오는 중입니다." description="잠시만 기다려주세요..." />
        ) : !cards.data || cards.data.length === 0 ? (
          <ExperienceState kind="empty" title="등록된 커리어 카드가 없습니다." description="위 폼을 통해 첫 번째 성공 스토리 카드를 추가해 보세요." />
        ) : (
          cards.data.map((item) => (
            <article key={item.id} className={`partner-card-item ${item.enabled ? "" : "disabled"}`}>
              {item.imageUrl && <img src={item.imageUrl} alt={item.alt ?? item.title} className="card-thumb" />}
              <div className="card-info">
                <div className="card-badge-row">{item.tag && <span className="card-tag">{item.tag}</span>}<span className="card-order">순서: {item.order}</span>{!item.enabled && <span className="card-status-off">비노출</span>}</div>
                {item.pretext && <div className="card-pretext">{item.pretext}</div>}
                <h4 className="card-title">{item.title}</h4>
                {item.story && <p className="card-story">{item.story}</p>}
              </div>
              <div className="card-item-actions">
                <button type="button" className="admin-outline icon-btn" onClick={() => handleEdit(item)}><Edit3 size={14} /></button>
                <button type="button" className="admin-outline icon-btn delete-btn" onClick={() => remove.mutate({ id: item.id })} disabled={remove.isPending}><Trash2 size={14} /></button>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
