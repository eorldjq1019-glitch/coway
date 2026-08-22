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
    setEditingId(null);
    setImageUrl("");
    setAlt("");
    setPretext("");
    setTitle("");
    setStory("");
    setTag("");
    setOrder(0);
    setEnabled(true);
  };

  const handleEdit = (item: PartnerCareerCard) => {
    setEditingId(item.id);
    setImageUrl(item.imageUrl ?? "");
    setAlt(item.alt ?? "");
    setPretext(item.pretext ?? "");
    setTitle(item.title ?? "");
    setStory(item.story ?? "");
    setTag(item.tag ?? "");
    setOrder(item.order);
    setEnabled(item.enabled);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = typeof reader.result === "string" ? reader.result.split(",")[1] : "";
      if (!base64) return;
      try {
        const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
        type AllowedMimeType = typeof allowedMimeTypes[number];
        const mimeType: AllowedMimeType = allowedMimeTypes.includes(file.type as AllowedMimeType)
          ? (file.type as AllowedMimeType)
          : "image/jpeg";
        const res = await upload.mutateAsync({
          folder: "career-cards",
          fileName: file.name,
          mimeType,
          base64,
        });
        setImageUrl(res.url);
        toast.success("이미지가 업로드되었습니다.");
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "업로드 실패";
        toast.error(msg);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    if (!title.trim()) return;
    save.mutate({
      id: editingId ?? undefined,
      imageUrl: imageUrl.trim(),
      alt: alt.trim(),
      pretext: pretext.trim(),
      title: title.trim(),
      story: story.trim(),
      tag: tag.trim(),
      order,
      enabled,
    });
  };

  return (
    <div className="ops-two-columns">
      <section className="admin-section">
        <div className="ops-section-heading">
          <Plus size={17} />
          <div>
            <h2>{editingId ? "커리어 카드 수정" : "새 커리어 카드 추가"}</h2>
            <p>메인 파트너스 커리어/활동 특장점 카드 설정</p>
          </div>
          {editingId ? (
            <button type="button" onClick={resetForm} className="admin-btn-secondary" style={{ marginLeft: "auto" }}>
              <X size={14} /> 취소
            </button>
          ) : null}
        </div>

        <label>
          이미지 URL
          <div style={{ display: "flex", gap: "8px" }}>
            <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https:// 또는 파일 업로드" />
            <button type="button" onClick={() => fileInputRef.current?.click()} disabled={upload.isPending}>
              <Upload size={14} /> {upload.isPending ? "업로드중..." : "업로드"}
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleFileUpload} />
          </div>
        </label>

        {imageUrl ? (
          <div style={{ margin: "8px 0", borderRadius: "6px", overflow: "hidden", maxWidth: "200px" }}>
            <img src={imageUrl} alt={alt || "카드 미리보기"} style={{ width: "100%", height: "auto", display: "block" }} />
          </div>
        ) : null}

        <label>
          대체 텍스트 (Alt)
          <input value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="이미지 설명 (접근성/SEO)" />
        </label>
        <label>
          상단 소제목 (Pretext)
          <input value={pretext} onChange={(e) => setPretext(e.target.value)} placeholder="예: SCENARIO 01" />
        </label>
        <label>
          제목 (Title)
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="카드 메인 타이틀" />
        </label>
        <label>
          상세 스토리 (Story)
          <textarea value={story} onChange={(e) => setStory(e.target.value)} placeholder="활동 설명 및 스토리 내용" rows={3} />
        </label>
        <label>
          태그 (Tag)
          <input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="예: #라이프스타일 #자유근무" />
        </label>

        <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
          <label style={{ flex: 1 }}>
            정렬 순서
            <input type="number" value={order} onChange={(e) => setOrder(parseInt(e.target.value, 10) || 0)} />
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "18px", cursor: "pointer" }}>
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
            활성화 노출
          </label>
        </div>

        <button type="button" disabled={!title.trim() || save.isPending} onClick={handleSave} style={{ marginTop: "16px" }}>
          <Save size={15} /> {save.isPending ? "저장 중..." : editingId ? "수정 완료" : "카드 등록"}
        </button>
      </section>

      <section className="admin-section">
        <div className="ops-section-heading">
          <div>
            <h2>등록된 커리어 카드 목록</h2>
            <p>순서 번호 오름차순으로 노출됩니다.</p>
          </div>
        </div>
        <div className="content-admin-list">
          {cards.isLoading ? (
            <ExperienceState kind="loading" title="커리어 카드를 불러오는 중..." description="Firestore 데이터를 확인하고 있습니다." className="admin-state-inline" />
          ) : cards.isError ? (
            <ExperienceState kind="error" title="불러오기 실패" description="네트워크 상태를 확인해주세요." actionLabel="재시도" onAction={() => cards.refetch()} className="admin-state-inline" />
          ) : cards.data && cards.data.length > 0 ? (
            cards.data.map((item: PartnerCareerCard) => (
              <article key={item.id} style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.alt || item.title} style={{ width: "64px", height: "48px", objectFit: "cover", borderRadius: "4px" }} />
                ) : null}
                <div style={{ flex: 1 }}>
                  <strong>[{item.order}] {item.title}</strong>
                  <p>{item.story || "스토리 없음"}</p>
                  <small>{item.enabled ? "공개중" : "비공개"}{item.tag ? ` · ${item.tag}` : ""}</small>
                </div>
                <button type="button" onClick={() => handleEdit(item)} style={{ padding: "4px 8px" }}>
                  <Edit3 size={14} />
                </button>
                <button type="button" onClick={() => remove.mutate({ id: item.id })} disabled={remove.isPending} style={{ padding: "4px 8px", color: "#dc2626" }}>
                  <Trash2 size={14} />
                </button>
              </article>
            ))
          ) : (
            <ExperienceState kind="empty" title="등록된 커리어 카드가 없습니다." description="왼쪽 폼에서 첫 카드를 등록해보세요." className="admin-state-inline" />
          )}
        </div>
      </section>
    </div>
  );
}
