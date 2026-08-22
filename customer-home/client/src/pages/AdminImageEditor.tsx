import { useEffect, useRef, useState } from "react";
import { Crop, Eye, RotateCcw, RotateCw, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import "./AdminImageEditor.css";

type Asset = { id: string; url: string; fileName: string; entityId: string; mimeType: string };

export default function AdminImageEditor({ asset, onClose, onSave }: { asset: Asset; onClose: () => void; onSave: (payload: { base64: string; fileName: string; mimeType: "image/png"; byteSize: number }) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rotation, setRotation] = useState(0);
  const [crop, setCrop] = useState(100);
  const [saving, setSaving] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  useEffect(() => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const angle = (rotation * Math.PI) / 180;
      const scale = crop / 100;
      const size = Math.max(image.width, image.height) * scale;
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) return;
      context.clearRect(0, 0, size, size);
      context.save();
      context.translate(size / 2, size / 2);
      context.rotate(angle);
      context.drawImage(image, -image.width * scale / 2, -image.height * scale / 2, image.width * scale, image.height * scale);
      context.restore();
    };
    image.src = asset.url;
  }, [asset.url, rotation, crop]);
  const save = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setSaving(true);
    canvas.toBlob((blob) => {
      if (!blob) { setSaving(false); return; }
      const reader = new FileReader();
      reader.onload = () => { onSave({ base64: String(reader.result).split(",")[1] ?? "", fileName: `${asset.fileName.replace(/\.[^.]+$/, "")}-edited.png`, mimeType: "image/png", byteSize: blob.size }); setSaving(false); };
      reader.readAsDataURL(blob);
    }, "image/png");
  };
  return <div className="admin-image-editor-backdrop" role="dialog" aria-modal="true"><section className="admin-image-editor"><header><div><span>ASSET REFINEMENT</span><h2>이미지 미세 조정</h2><small>{asset.fileName}</small></div><button onClick={onClose} aria-label="닫기"><X size={18} /></button></header><div className={compareMode ? "admin-image-editor-stage is-compare" : "admin-image-editor-stage"}>{compareMode && <div className="admin-image-editor-original"><img src={asset.url} alt="원본 이미지" /><span>ORIGINAL</span></div>}<div className="admin-image-editor-result"><canvas ref={canvasRef} /><span>{compareMode ? "EDITED" : "EDIT PREVIEW"}</span></div><div className="admin-image-editor-grid" /></div><div className="admin-image-editor-controls"><label><Crop size={15} /> 크롭 <input type="range" min="60" max="100" value={crop} onChange={(event) => setCrop(Number(event.target.value))} /><b>{crop}%</b></label><div><Button variant="outline" onClick={() => setCompareMode((value) => !value)}><Eye size={15} /> {compareMode ? "수정 결과만" : "원본과 비교"}</Button><Button variant="outline" onClick={() => setRotation((value) => value - 90)}><RotateCcw size={15} /> 왼쪽 회전</Button><Button variant="outline" onClick={() => setRotation((value) => value + 90)}><RotateCw size={15} /> 오른쪽 회전</Button></div></div><footer><span>원본과 AI 처리 결과는 별도 자산으로 유지됩니다.</span><Button onClick={save} disabled={saving}><Save size={15} /> {saving ? "처리 중..." : "편집 결과 저장"}</Button></footer></section></div>;
}
