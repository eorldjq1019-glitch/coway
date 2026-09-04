import React, { useState, useEffect, useRef } from "react";
import { Play, Pause, ChevronLeft, ChevronRight, X, Sparkles, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/track";

const TOUR_ROOMS = [
  { id: "living", label: "거실" },
  { id: "kitchen", label: "주방" },
  { id: "bathroom", label: "욕실" },
  { id: "bedroom", label: "침실" },
];

interface Props {
  open: boolean;
  onClose: () => void;
  currentSceneId: string;
  onChangeScene: (sceneId: string) => void;
  products: any[];
  onStartWithHousing?: () => void;
}

export function ShowroomTourMode({
  open,
  onClose,
  currentSceneId,
  onChangeScene,
  products,
  onStartWithHousing,
}: Props) {
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [roomIndex, setRoomIndex] = useState<number>(0);
  const touchStartX = useRef<number>(0);

  // prefers-reduced-motion 감지
  const isReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (open) {
      track("step", "tour_start");
      const initialIdx = TOUR_ROOMS.findIndex((r) => r.id === currentSceneId);
      if (initialIdx !== -1) setRoomIndex(initialIdx);
    }
  }, [open]);

  // 4초 자동 전환 (prefers-reduced-motion 활성 시 수동으로만 전환)
  useEffect(() => {
    if (!open || !isPlaying || isReducedMotion) return;

    const timer = setInterval(() => {
      setRoomIndex((prev) => {
        const next = (prev + 1) % TOUR_ROOMS.length;
        onChangeScene(TOUR_ROOMS[next].id);
        track("step", "tour_room", { sceneId: TOUR_ROOMS[next].id });
        return next;
      });
    }, 4000);

    return () => clearInterval(timer);
  }, [open, isPlaying, isReducedMotion, onChangeScene]);

  if (!open) return null;

  const currentRoom = TOUR_ROOMS[roomIndex] || TOUR_ROOMS[0];
  const roomProducts = products.filter((p) => p.room === currentRoom.id);

  const goToRoom = (idx: number) => {
    const safeIdx = (idx + TOUR_ROOMS.length) % TOUR_ROOMS.length;
    setRoomIndex(safeIdx);
    onChangeScene(TOUR_ROOMS[safeIdx].id);
    track("step", "tour_room", { sceneId: TOUR_ROOMS[safeIdx].id });
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const diff = e.changedTouches[0].clientX - touchStartX.current;
    if (diff > 50) goToRoom(roomIndex - 1); // 스와이프 오른쪽 -> 이전
    if (diff < -50) goToRoom(roomIndex + 1); // 스와이프 왼쪽 -> 다음
  };

  const handleFinish = () => {
    track("step", "tour_finish");
    onStartWithHousing?.();
    onClose();
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="fixed inset-x-0 bottom-6 z-40 flex flex-col items-center px-4 pointer-events-none"
    >
      <div className="w-full max-w-lg bg-background/95 backdrop-blur-md border rounded-2xl shadow-2xl p-4 pointer-events-auto space-y-3">
        {/* 상단 룸 탭 및 닫기 */}
        <div className="flex items-center justify-between border-b pb-2">
          <div className="flex items-center gap-1.5 font-bold text-xs text-foreground">
            <Sparkles className="w-4 h-4 text-primary" />
            <span>3D 홈투어 모드: {currentRoom.label}</span>
          </div>
          <button onClick={onClose} className="p-1 rounded-full text-muted-foreground hover:bg-muted">
            <X size={16} />
          </button>
        </div>

        {/* 현재 방 배치 제품 오버레이 리스트 */}
        <div className="space-y-1">
          <span className="text-[11px] text-muted-foreground font-semibold">이 공간의 코웨이 배치 제품</span>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {roomProducts.length === 0 ? (
              <span className="text-xs text-muted-foreground py-1">배치된 제품이 없습니다.</span>
            ) : (
              roomProducts.map((p) => (
                <div key={p.id} className="p-2 rounded-lg bg-muted/40 border text-[11px] shrink-0 max-w-[200px]">
                  <strong className="block text-foreground truncate">{p.name}</strong>
                  <span className="text-[11px] text-muted-foreground truncate block">
                    {p.placementLabel || p.model || "공간 맞춤 제품"}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 컨트롤 바 */}
        <div className="flex items-center justify-between pt-1 border-t">
          <div className="flex items-center gap-1">
            <Button size="sm" variant="outline" onClick={() => goToRoom(roomIndex - 1)} className="h-8 w-8 p-0">
              <ChevronLeft size={16} />
            </Button>
            {!isReducedMotion && (
              <Button size="sm" variant="outline" onClick={() => setIsPlaying(!isPlaying)} className="h-8 w-8 p-0">
                {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => goToRoom(roomIndex + 1)} className="h-8 w-8 p-0">
              <ChevronRight size={16} />
            </Button>
          </div>

          <Button size="sm" onClick={handleFinish} className="h-8 text-xs font-bold gap-1">
            <Home size={13} /> 이 집으로 시작하기
          </Button>
        </div>
      </div>
    </div>
  );
}
export default ShowroomTourMode;
