import { useState, useRef } from "react";
import { Plus, Trash2, Save, Upload, Edit3, X } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ASSET_UPLOAD_TEXT, UPLOAD_MAX_BYTES } from "@/lib/assetUploadText";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import type { PartnerHeroSlide } from "../../../../server/db/partnerFrontendContent";
import "../../pages/AdminPartnerFrontend.css";

export function AdminPartnerHeroSection() {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [alt, setAlt] = useState("");
  const [eyebrow, setEyebrow] = useState("");
  const [headline, setHeadline] = useState("");
  const [order, setOrder] = useState(0);
  const [enabled, setEnabled] = useState(true);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const slides = trpc.partnerAdmin.heroSlides.useQuery();
  const utils = trpc.useUtils();

  const upload = trpc.partnerAdmin.uploadImage.useMutation();
  const save = trpc.partnerAdmin.upsertHeroSlide.useMutation({
    onSuccess: () => {
      resetForm();
      utils.partnerAdmin.heroSlides.invalidate();
      toast.success(editingId ? "슬라이드가 수정되었습니다." : "슬라이드가 추가되었습니다.");
    },
    onError: (err: { message: string }) => toast.error(err.message),
  });

  const remove = trpc.partnerAdmin.deleteHeroSlide.useMutation({
    onSuccess: () => {
      utils.partnerAdmin.heroSlides.invalidate();
      toast.success("슬라이드가 삭제되었습니다.");
    },
    onError: (err: { message: string }) => toast.error(err.message),
  });

  const resetForm = () => {
    setEditingId(null); setImageUrl(""); setAlt(""); setEyebrow(""); setHeadline(""); setOrder(0); setEnabled(true);
  };

  const handleEdit = (item: PartnerHeroSlide) => {
    setEditingId(item.id); setImageUrl(item.imageUrl); setAlt(item.alt ?? "");
    setEyebrow(item.eyebrow ?? ""); setHeadline(item.headline ?? ""); setOrder(item.order); setEnabled(item.enabled);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > UPLOAD_MAX_BYTES) {
      toast.error(ASSET_UPLOAD_TEXT.tooLarge);
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = typeof reader.result === "string" ? reader.result.split(",")[1] : "";
      if (!base64) return;
      try {
        const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
        type AllowedMimeType = typeof allowedMimeTypes[number];
        const mimeType = (allowedMimeTypes.includes(file.type as any) ? file.type : "image/jpeg") as AllowedMimeType;
        const res = await upload.mutateAsync({ folder: "hero-slides", fileName: file.name, mimeType, base64 });
        setImageUrl(res.url);
        toast.success("이미지가 업로드되었습니다.");
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "업로드 실패");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    if (!imageUrl.trim() || !headline.trim()) return;
    save.mutate({ id: editingId ?? undefined, imageUrl: imageUrl.trim(), alt: alt.trim(), eyebrow: eyebrow.trim(), headline: headline.trim(), order, enabled });
  };

  return (
    <div className="ops-two-columns">
      <section className="admin-section">
        <div className="ops-section-heading">
          <Plus size={17} />
          <div>
            <h2>{editingId ? "슬라이드 수정" : "새 슬라이드 추가"}</h2>
            <p>메인 세컨드잡 히어로 스와이퍼 슬라이드 설정</p>
          </div>
          {editingId ? (
            <button type="button" onClick={resetForm} className="admin-btn-secondary" style={{ marginLeft: "auto" }}>
              <X size={14} /> 취소
            </button>
          ) : null}
        </div>

        <div className="form-row">
          <label>이미지 URL</label>
          <div className="image-input-group">
            <input type="text" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https:// 또는 파일 업로드" />
            <button type="button" className="admin-btn admin-btn-outline" onClick={() => fileInputRef.current?.click()} disabled={upload.isPending}>
              <Upload size={14} /> {upload.isPending ? "업로드중..." : "업로드"}
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleFileUpload} />
          </div>
        </div>

        {imageUrl ? (
          <div style={{ margin: "8px 0", borderRadius: "6px", overflow: "hidden", maxWidth: "200px" }}>
            <img src={imageUrl} alt={alt || "슬라이드 미리보기"} style={{ width: "100%", height: "auto", display: "block" }} />
          </div>
        ) : null}

        <div className="form-row">
          <label>대체 텍스트</label>
          <input type="text" value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="이미지 설명 (접근성/SEO)" />
        </div>
        <div className="form-row">
          <label>상단 소제목</label>
          <input type="text" value={eyebrow} onChange={(e) => setEyebrow(e.target.value)} placeholder="예: COWAY PARTNERS" />
        </div>
        <div className="form-row">
          <label>헤드라인</label>
          <input type="text" value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="슬라이드 메인 헤드라인 제목" />
        </div>

        <div className="form-row">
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
        </div>

        <button type="button" className="admin-btn admin-btn-approve" disabled={!imageUrl.trim() || !headline.trim() || save.isPending} onClick={handleSave} style={{ marginTop: "16px" }}>
          <Save size={15} /> {save.isPending ? ADMIN_STATE_TEXT.saving : editingId ? "수정 완료" : "슬라이드 등록"}
        </button>
      </section>

      <section className="admin-section">
        <div className="ops-section-heading">
          <div>
            <h2>등록된 히어로 슬라이드 목록</h2>
            <p>순서 번호 오름차순으로 노출됩니다.</p>
          </div>
        </div>
        <div className="content-admin-list">
          {slides.isLoading ? (
            <ExperienceState kind="loading" title="슬라이드를 불러오는 중..." description="Firestore 데이터를 확인하고 있습니다." className="admin-state-inline" />
          ) : slides.isError ? (
            <ExperienceState kind="error" title="불러오기 실패" description="네트워크 상태를 확인해주세요." actionLabel="재시도" onAction={() => slides.refetch()} className="admin-state-inline" />
          ) : slides.data && slides.data.length > 0 ? (
            slides.data.map((item: PartnerHeroSlide) => (
              <article key={item.id} style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                <img src={item.imageUrl} alt={item.alt || item.headline} style={{ width: "64px", height: "48px", objectFit: "cover", borderRadius: "4px" }} />
                <div style={{ flex: 1 }}>
                  <strong>[{item.order}] {item.headline}</strong>
                  <p>{item.eyebrow || "소제목 없음"}</p>
                  <small>{item.enabled ? "공개중" : "비공개"}</small>
                </div>
                <button type="button" onClick={() => handleEdit(item)} style={{ padding: "4px 8px" }}>
                  <Edit3 size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (remove.isPending) return;
                    if (window.confirm(`히어로 슬라이드 "${item.headline}" 항목을 정말 삭제하시겠습니까?\n삭제 즉시 공개 페이지에 반영됩니다.`)) {
                      remove.mutate({ id: item.id });
                    }
                  }}
                  disabled={remove.isPending}
                  style={{ padding: "4px 8px", color: "var(--admin-danger-text)" }}
                >
                  <Trash2 size={14} />
                </button>
              </article>
            ))
          ) : (
            <ExperienceState kind="empty" title="등록된 히어로 슬라이드가 없습니다." description="왼쪽 폼에서 첫 슬라이드를 등록해보세요." className="admin-state-inline" />
          )}
        </div>
      </section>
    </div>
  );
}
