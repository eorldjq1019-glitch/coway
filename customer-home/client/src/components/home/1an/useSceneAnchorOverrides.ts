import { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import type { RoomAnchor } from "./roomAnchors";

/**
 * 관리자에서 저장한 앵커를 읽는다.
 *
 * 값이 없거나 조회가 실패해도 화면은 코드 상수로 그려져야 한다.
 * 테스트처럼 tRPC 컨텍스트가 없는 환경에서도 죽지 않도록 조회를 감싼다.
 */
export function useSceneAnchorOverrides(): Record<string, RoomAnchor> {
  let rows: Array<{ key: string; bottomY: number; centerX: number; widthPct: number }> = [];
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks -- 컨텍스트가 없으면 훅 호출 자체가 던진다.
    const query = trpc.sceneAnchors.list.useQuery(undefined, { staleTime: 5 * 60_000, retry: false });
    rows = query.data ?? [];
  } catch {
    rows = [];
  }

  return useMemo(() => {
    const map: Record<string, RoomAnchor> = {};
    for (const row of rows) {
      map[row.key] = { bottomY: row.bottomY, centerX: row.centerX, widthPct: row.widthPct };
    }
    return map;
  }, [rows]);
}
