import { useCallback, useEffect, useRef, useState } from "react";

/**
 * 고객이 실사 화면에서 제품을 조금씩 옮길 수 있게 한다.
 *
 * 사장님 결정(2026-09-08): "정수기면 그 정수기 배경 안에서만 옮길 수 있게."
 * 그래서 자유 배치가 아니라 **앵커 기준 오프셋**이고, 아래 두 가지로 묶인다.
 *  1. 배경이 바뀌면(카테고리·주거형 전환) 오프셋을 0으로 되돌린다.
 *  2. 이동 폭을 제한해 바닥·상판 맥락을 벗어나지 못하게 한다.
 */
export const NUDGE_LIMIT_X_PCT = 18;
export const NUDGE_LIMIT_Y_PCT = 8;

export interface ProductNudge {
  /** 좌우 이동량. 스테이지 폭 기준 % */
  dx: number;
  /** 상하 이동량. 스테이지 높이 기준 % (양수면 위로) */
  dy: number;
}

export function clampNudge(value: number, limit: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(limit, Math.max(-limit, Math.round(value * 10) / 10));
}

interface Options {
  /** 배경이 바뀌면 이 값이 바뀌어야 한다(주거형-카테고리 키). */
  resetKey: string;
  stageWidth: number;
  stageHeight: number;
  /** 확대 중에는 이동을 막는다. 확대 상태의 드래그는 화면 이동이라 서로 충돌한다. */
  enabled: boolean;
}

export function useProductNudge({ resetKey, stageWidth, stageHeight, enabled }: Options) {
  const [nudge, setNudge] = useState<ProductNudge>({ dx: 0, dy: 0 });
  const dragStart = useRef<{ x: number; y: number; base: ProductNudge } | null>(null);
  const [dragging, setDragging] = useState(false);

  // 배경이 바뀌면 제자리로. 다른 방에 옮겨 놓은 좌표가 남으면 제품이 엉뚱한 곳에 뜬다.
  useEffect(() => {
    setNudge({ dx: 0, dy: 0 });
    dragStart.current = null;
    setDragging(false);
  }, [resetKey]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!enabled) return;
      dragStart.current = { x: e.clientX, y: e.clientY, base: nudge };
      setDragging(true);
    },
    [enabled, nudge],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      const start = dragStart.current;
      if (!start || !enabled || stageWidth <= 0 || stageHeight <= 0) return;
      const dxPct = ((e.clientX - start.x) / stageWidth) * 100;
      const dyPct = ((start.y - e.clientY) / stageHeight) * 100;
      setNudge({
        dx: clampNudge(start.base.dx + dxPct, NUDGE_LIMIT_X_PCT),
        dy: clampNudge(start.base.dy + dyPct, NUDGE_LIMIT_Y_PCT),
      });
    },
    [enabled, stageWidth, stageHeight],
  );

  const endDrag = useCallback(() => {
    dragStart.current = null;
    setDragging(false);
  }, []);

  const reset = useCallback(() => setNudge({ dx: 0, dy: 0 }), []);

  return { nudge, dragging, reset, moved: nudge.dx !== 0 || nudge.dy !== 0, onPointerDown, onPointerMove, endDrag };
}
