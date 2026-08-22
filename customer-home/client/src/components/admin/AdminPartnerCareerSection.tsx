import { useState, useRef } from "react";
import { Plus, Trash2, Save, Upload, Edit3, X } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import type { PartnerCareerCard } from "../../../../server/db/partnerFrontendContent";

export function AdminPartnerCareerSection() {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [icon, setIcon] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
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
    setIcon("");
    setTitle("");
    setDescription("");
    setOrder(0);
    setEnabled(true);
  };

  const handleEdit = (item: PartnerCareerCard) => {
    setEditingId(item.id);
    setIcon(item.icon);
    setTitle(item.title);
    setDescription(item.description);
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
        const res = await upload.mutateAsync({
          folder: "career-cards",
          fileName: file.name,
          mimeType: file.type || "image/jpeg",
          base64,
        });
        setIcon(res.url);
        toast.success("아이콘 이미지가 업로드되었습니다.");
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
      icon: icon.trim() || "default",
      title: title.trim(),
      description: description.trim(),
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
          아이콘 / 이미지 URL
          <div style={{ display: "flex", gap: "8px" }}>
            <input value={icon} onChange={(e) => setIcon(e.target.value)} placeholder="아이콘 이름 또는 이미지 URL" />
            <button type="button" onClick={() => fileInputRef.current?.click()} disabled={upload.isPending}>
              <Upload size={14} /> {upload.isPending ? "업로드중..." : "업로드"}
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleFileUpload} />
          </div>
        </label>

        <label>
          제목 (Title)
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="카드 제목" />
        </label>
        <label>
          설명 (Description)
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="특장점 또는 활동 카드 설명 문구" rows={3} />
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
                <div style={{ flex: 1 }}>
                  <strong>[{item.order}] {item.title}</strong>
                  <p>{item.description || "설명 없음"}</p>
                  <small>{item.enabled ? "공개중" : "비공개"} · 아이콘: {item.icon}</small>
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
