import React, { useState, useRef, useEffect } from "react";
import { X, Wand2, Sparkles, Check, Move } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import {
  renderStudioComposition, loadImage, blobToBase64, prepareImageUpload, BACKGROUND_PRESETS,
} from "./studioCompose";
import { LegacyShowroomFold } from "../LegacyShowroomFold";
import { LEGACY_SHOWROOM_TEXTS } from "@/lib/legacyShowroomTexts";
import "./AdminImageStudioModal.css";

interface AdminImageStudioModalProps {
  isOpen: boolean; onClose: () => void; productId?: string;
  productImage: string; onSaveComposedImage: (url: string) => void;
}

export function AdminImageStudioModal({
  isOpen, onClose, productId, productImage, onSaveComposedImage,
}: AdminImageStudioModalProps) {
  const [selectedBg, setSelectedBg] = useState(BACKGROUND_PRESETS[0]?.src || "");
  const [posX, setPosX] = useState(50);
  const [posY, setPosY] = useState(50);
  const [scale, setScale] = useState(0.8);
  const [shadowBlur, setShadowBlur] = useState(15);
  const [shadowOpacity, setShadowOpacity] = useState(0.4);
  const [brightness, setBrightness] = useState(100);
  const [isAiRemoving, setIsAiRemoving] = useState(false);
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestIdRef = useRef(0);
  const uploadMutation = trpc.adminAssets.upload.useMutation();

  useEffect(() => {
    if (!isOpen) {
      requestIdRef.current++;
      setCutoutUrl(null); setAiError(null); setIsAiRemoving(false); setIsSaving(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let isCancelled = false;
    const activeProdSrc = cutoutUrl || productImage || "/products/coway_purifier.png";

    Promise.all([loadImage(selectedBg), loadImage(activeProdSrc)])
      .then(([bgImg, prodImg]) => {
        if (isCancelled || !canvasRef.current) return;
        renderStudioComposition(canvasRef.current, bgImg, prodImg, {
          canvasWidth: 800, canvasHeight: 500,
          productNaturalWidth: prodImg.naturalWidth || prodImg.width || 400,
          productNaturalHeight: prodImg.naturalHeight || prodImg.height || 400,
          posX, posY, scale, shadowBlur, shadowOpacity, brightness,
        });
      })
      .catch(() => {});

    return () => { isCancelled = true; };
  }, [isOpen, selectedBg, cutoutUrl, productImage, posX, posY, scale, shadowBlur, shadowOpacity, brightness]);

  const handleAiRemoveBackground = async () => {
    if (!productId?.trim()) { toast.error("Please save product first"); return; }
    setIsAiRemoving(true); setAiError(null);
    const thisReq = ++requestIdRef.current;
    try {
      const { blob, base64, ext } = await prepareImageUpload(productImage || "/products/coway_purifier.png");
      const safeId = productId.trim().replace(/[^\w.-]/g, "_");
      const res = await uploadMutation.mutateAsync({
        assetType: "product", entityId: safeId, fileName: `cutout_${Date.now().toString(36)}${ext}`,
        mimeType: blob.type as any, byteSize: blob.size, base64, removeBackground: true,
      });
      if (thisReq !== requestIdRef.current) return;
      if (!res.processed?.url) {
        const errMsg = res.processingError || "AI background removal failed.";
        setCutoutUrl(null); setAiError(errMsg); toast.error(errMsg); return;
      }
      setCutoutUrl(res.processed.url); setAiError(null);
      toast.success("AI 누끼 추출이 완료되었습니다.");
    } catch (err) {
      if (thisReq !== requestIdRef.current) return;
      const msg = err instanceof Error ? err.message : "AI removal failed";
      setCutoutUrl(null); setAiError(msg); toast.error(msg);
    } finally {
      if (thisReq === requestIdRef.current) setIsAiRemoving(false);
    }
  };

  const handleApplyToScene = async () => {
    if (!productId?.trim() || !cutoutUrl || !canvasRef.current) {
      toast.error(!productId?.trim() ? "Please save product first" : "AI cutout required");
      return;
    }
    setIsSaving(true);
    try {
      const blob = await new Promise<Blob | null>((res) => canvasRef.current?.toBlob(res, "image/jpeg", 0.92));
      if (!blob) throw new Error("Canvas conversion failed");
      const base64 = await blobToBase64(blob);
      const safeId = productId.trim().replace(/[^\w.-]/g, "_");
      const res = await uploadMutation.mutateAsync({
        assetType: "product", entityId: safeId, fileName: `composed_${Date.now().toString(36)}.jpg`,
        mimeType: "image/jpeg", byteSize: blob.size, base64, removeBackground: false,
      });
      if (!res.original?.url) throw new Error("Server returned no URL");
      onSaveComposedImage(res.original.url);
      toast.success("공간 합성 실사 씬이 제품에 완벽하게 적용되었습니다!");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="studio-modal-overlay">
      <div className="studio-modal-card">
        <header className="studio-header">
          <div>
            <span className="studio-tag"><Wand2 size={12} /> {LEGACY_SHOWROOM_TEXTS.aiStudioTitle}</span>
            <h2>{LEGACY_SHOWROOM_TEXTS.aiStudioTitle}</h2>
            <span style={{ display: "none" }}>코웨이 럭셔리 공간 씬 & AI 이미지 스튜디오</span>
          </div>
          <button type="button" onClick={onClose} className="studio-close-btn"><X size={18} /></button>
        </header>

        <div className="studio-body-grid">
          <div className="studio-canvas-wrap">
            <div className="canvas-frame"><canvas ref={canvasRef} className="studio-live-canvas" /></div>
            <p className="canvas-tip"><Move size={12} /> 우측 슬라이더로 공간 내 가전의 위치와 그림자를 미세 조정하세요.</p>
          </div>

          <div className="studio-controls-panel">
            <section className="control-group">
              <label className="group-label">1. AI 스마트 누끼 추출</label>
              <button
                type="button" className="ai-magic-btn" onClick={handleAiRemoveBackground}
                disabled={isAiRemoving || !productId?.trim()}
                title={!productId?.trim() ? "Save product first" : undefined}
              >
                <Sparkles size={14} className={isAiRemoving ? "animate-spin" : ""} />
                {isAiRemoving ? "AI 외곽선 분리 중..." : cutoutUrl ? "✅ AI 누끼 적용됨" : "1초 AI 자동 누끼 분리"}
              </button>
              {aiError && <p className="text-[11px] text-destructive mt-1">{aiError}</p>}
            </section>

            <section className="control-group">
              <label className="group-label">2. 평형별 공간 배경 템플릿</label>
              <div className="bg-preset-list">
                {BACKGROUND_PRESETS.map((bg) => (
                  <button key={bg.id} type="button" className={`preset-btn ${selectedBg === bg.src ? "active" : ""}`} onClick={() => setSelectedBg(bg.src)}>
                    {bg.label}
                  </button>
                ))}
              </div>
            </section>

            <section className="control-group">
              <label className="group-label">3. 공간 원근감 & 바닥 그림자</label>
              <div className="slider-row"><span>크기 ({Math.round(scale * 100)}%)</span><input type="range" min="0.3" max="1.5" step="0.05" value={scale} onChange={(e) => setScale(Number(e.target.value))} /></div>
              <div className="slider-row"><span>가로 위치 ({posX}%)</span><input type="range" min="10" max="90" value={posX} onChange={(e) => setPosX(Number(e.target.value))} /></div>
              <div className="slider-row"><span>세로 위치 ({posY}%)</span><input type="range" min="10" max="90" value={posY} onChange={(e) => setPosY(Number(e.target.value))} /></div>
              <div className="slider-row"><span>그림자 농도 ({Math.round(shadowOpacity * 100)}%)</span><input type="range" min="0" max="1" step="0.05" value={shadowOpacity} onChange={(e) => setShadowOpacity(Number(e.target.value))} /></div>
              <div className="slider-row"><span>조명 밝기 ({brightness}%)</span><input type="range" min="70" max="130" value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} /></div>
            </section>

            <footer className="studio-actions">
              <button type="button" className="btn-cancel" onClick={onClose}>취소</button>
              <LegacyShowroomFold>
                <button
                  type="button" className="btn-save-compose" onClick={handleApplyToScene}
                  disabled={!cutoutUrl || isSaving || !productId?.trim()}
                  title={!productId?.trim() ? "Save product first" : !cutoutUrl ? "AI cutout required" : undefined}
                >
                  {isSaving ? "Saving..." : <><Check size={14} /> 실사 쇼룸 씬으로 적용</>}
                </button>
              </LegacyShowroomFold>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
