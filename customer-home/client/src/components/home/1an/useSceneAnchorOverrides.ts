import { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import type { RoomAnchor } from "./roomAnchors";

/**
 * 관리자에서 저장한 앵커를 읽는다.
 * 값이 없거나 조회가 실패해도 data가 없으므로 빈 맵을 반환하여 화면은 코드 상수로 그려진다.
 */
export function useSceneAnchorOverrides(): Record<string, RoomAnchor> {
  const query = trpc.sceneAnchors.list.useQuery(undefined, { staleTime: 5 * 60_000, retry: false });

  return useMemo(() => {
    const map: Record<string, RoomAnchor> = {};
    for (const row of query.data ?? []) {
      map[row.key] = { bottomY: row.bottomY, centerX: row.centerX, widthPct: row.widthPct };
    }
    return map;
  }, [query.data]);
}
