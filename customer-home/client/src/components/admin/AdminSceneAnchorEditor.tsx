import { useEffect, useMemo, useRef, useState } from "react";
import { Save, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { HOUSING_IDS, pointerToAnchor, snapPercent, type SceneAnchor } from "@shared/sceneAnchorTypes";
import { ROOM_ANCHORS } from "@/components/home/1an/roomAnchors";
import { resolveRoomBackground } from "@/components/home/1an/realsceneTypes";
import { pickProductImage, loadCategoryManifest } from "@/lib/randomProductImage";
import { useSceneAnchorSlugs, HOUSING_LABELS, SLUG_LABELS } from "./sceneAnchorEditorData";
import "./AdminSceneAnchorEditor.css";

/**
 * 고객 실사 화면의 앵커(제품이 놓이는 자리·크기)를 관리자에서 직접 조정한다.
 * 이전 마커 편집기는 고객 화면이 더 이상 쓰지 않는 좌표를 고치고 있었다.
 */
export function AdminSceneAnchorEditor() {
  const [housing, setHousing] = useState<string>(HOUSING_IDS[0]);
  const [slug, setSlug] = useState<string>("purifier");
  const [draft, setDraft] = useState<SceneAnchor | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const slugs = useSceneAnchorSlugs();
  const utils = trpc.useUtils();
  const saved = trpc.sceneAnchors.list.useQuery(undefined, { staleTime: 10_000 });
  const saveMutation = trpc.sceneAnchors.save.useMutation({
    onSuccess: async () => {
      toast.success("앵커를 저장했습니다. 고객 화면에 바로 반영됩니다.");
      await utils.sceneAnchors.list.invalidate();
      setDraft(null);
    },
    onError: (e) => toast.error(e.message || "저장에 실패했습니다."),
  });

  const key = `${housing}-${slug}`;
  const savedByKey = useMemo(
    () => new Map((saved.data ?? []).map((a) => [a.key, { bottomY: a.bottomY, centerX: a.centerX, widthPct: a.widthPct }])),
    [saved.data],
  );
  const storedAnchor = savedByKey.get(key);
  const anchor: SceneAnchor = draft ?? storedAnchor ?? ROOM_ANCHORS[key] ?? { bottomY: 80, centerX: 50, widthPct: 28 };

  const background = resolveRoomBackground(housing, slug, slug);

  // 카테고리 매니페스트는 게을리 불러온다. 기다리지 않으면 첫 렌더에서 제품이 비어 보인다.
  const [manifestTick, setManifestTick] = useState(0);
  useEffect(() => {
    let alive = true;
    // 스탠드 정수기 등 "-stand" 접미어는 매니페스트에 없다. 기본 카테고리로 되돌린다.
    loadCategoryManifest(slug.replace(/-stand$/, "")).then(() => { if (alive) setManifestTick((n) => n + 1); });
    return () => { alive = false; };
  }, [slug]);

  const nukki = useMemo(
    () => pickProductImage(slug.replace(/-stand$/, ""), { size: "full" })?.full ?? "",
    // manifestTick은 매니페스트가 도착했음을 알리는 신호다.
    [slug, manifestTick],
  );

  const moveTo = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    setDraft({ ...anchor, ...pointerToAnchor(clientX, clientY, rect) });
  };

  const selectTarget = (nextHousing: string, nextSlug: string) => {
    setHousing(nextHousing);
    setSlug(nextSlug);
    setDraft(null);
  };

  return (
    <div className="anchor-editor">
      <div className="anchor-editor-controls">
        <div className="anchor-housing-tabs">
          {HOUSING_IDS.map((id) => (
            <button key={id} type="button" className={cn(id === housing && "is-active")} onClick={() => selectTarget(id, slug)}>
              {HOUSING_LABELS[id]}
            </button>
          ))}
        </div>
        <label className="anchor-slug-select">
          <span>카테고리</span>
          <select value={slug} onChange={(e) => selectTarget(housing, e.target.value)}>
            {slugs.map((s) => (
              <option key={s} value={s}>{SLUG_LABELS[s] ?? s}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="anchor-editor-body">
        <div
          ref={stageRef}
          className="anchor-stage"
          style={{ backgroundImage: `url(${background.src})` }}
          onPointerDown={(e) => { draggingRef.current = true; moveTo(e.clientX, e.clientY); }}
          onPointerMove={(e) => { if (draggingRef.current) moveTo(e.clientX, e.clientY); }}
          onPointerUp={() => { draggingRef.current = false; }}
          onPointerLeave={() => { draggingRef.current = false; }}
        >
          <div
            className="anchor-product"
            style={{ left: `${anchor.centerX}%`, bottom: `${100 - anchor.bottomY}%`, width: `${anchor.widthPct}%` }}
          >
            {nukki ? <img src={nukki} alt="" draggable={false} /> : <div className="anchor-product-blank" />}
          </div>
          <div className="anchor-floor-line" style={{ top: `${anchor.bottomY}%` }} />
        </div>

        <div className="anchor-editor-panel">
          <p className="anchor-hint">배경을 눌러 제품을 옮기고, 아래 막대로 크기를 맞춥니다. 저장하면 이 주거형·카테고리를 보는 모든 고객 화면이 같이 바뀝니다.</p>
          <label>
            <span>가로 위치 {anchor.centerX}%</span>
            <input type="range" min={2} max={98} step={0.5} value={anchor.centerX}
              onChange={(e) => setDraft({ ...anchor, centerX: snapPercent(Number(e.target.value)) })} />
          </label>
          <label>
            <span>바닥 높이 {anchor.bottomY}%</span>
            <input type="range" min={20} max={98} step={0.5} value={anchor.bottomY}
              onChange={(e) => setDraft({ ...anchor, bottomY: snapPercent(Number(e.target.value)) })} />
          </label>
          <label>
            <span>기준 크기 {anchor.widthPct}%</span>
            <input type="range" min={5} max={80} step={0.5} value={anchor.widthPct}
              onChange={(e) => setDraft({ ...anchor, widthPct: snapPercent(Number(e.target.value)) })} />
          </label>
          <div className="anchor-editor-actions">
            <Button type="button" variant="outline" size="sm" onClick={() => setDraft(null)} disabled={!draft}>
              <RotateCcw size={14} /> 되돌리기
            </Button>
            <Button type="button" size="sm" disabled={!draft || saveMutation.isPending}
              onClick={() => draft && saveMutation.mutate({ key, anchor: draft })}>
              <Save size={14} /> {saveMutation.isPending ? "저장 중" : "저장"}
            </Button>
          </div>
          <small className="anchor-key-readout">{key}{storedAnchor ? " · 저장된 값 사용 중" : " · 기본값 사용 중"}</small>
        </div>
      </div>
    </div>
  );
}
