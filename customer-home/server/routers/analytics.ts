import { z } from "zod";
import { managerProcedure, router } from "../_core/trpc.js";
import { getAnalyticsEvents } from "../db/analyticsEvents.js";
import { ymdKst } from "../../shared/kst.js";

interface CacheEntry {
  data: any;
  cachedAt: number;
}

const summaryCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 60 * 1000; // 60초 메모리 캐시

export const analyticsRouter = router({
  summary: managerProcedure
    .input(
      z.object({
        app: z.enum(["customer", "partners"]).default("customer"),
        from: z.number().optional(),
        to: z.number().optional(),
      })
    )
    .query(async ({ input }: { input: { app: "customer" | "partners"; from?: number; to?: number } }) => {
      const now = Date.now();
      const fromTs = input.from ?? now - 7 * 24 * 60 * 60 * 1000;
      const toTs = input.to ?? now;
      const cacheKey = `${input.app}_${fromTs}_${toTs}`;

      const cached = summaryCache.get(cacheKey);
      if (cached && now - cached.cachedAt < CACHE_TTL_MS) {
        return cached.data;
      }

      const events = await getAnalyticsEvents({
        app: input.app,
        fromTs,
        toTs,
      });

      // 1. 일별 방문 & 고유 세션
      const dailyMap = new Map<string, { views: number; sids: Set<string> }>();
      const allSids = new Set<string>();
      const sidDays = new Map<string, Set<string>>();

      // 2. 퍼널 집계 (단계별 고유 sid 수)
      const funnelCounts: Record<string, Set<string>> = {
        page_view: new Set(),
        housing_select: new Set(),
        showroom: new Set(),
        product_sheet: new Set(),
        cart: new Set(),
        consult_open: new Set(),
        consult_submit: new Set(),
        apply_start: new Set(),
        apply_submit: new Set(),
      };

      // 3. 체류/씬 상위 10
      const sceneDwell = new Map<string, { views: number; totalDwellMs: number }>();

      // 4. 유입처
      const sourceCounts: Record<string, number> = { direct: 0, utm: 0, referral: 0, share: 0 };

      // 5. 기기 & 언어
      const devices = { mobile: 0, desktop: 0, bot: 0 };
      const languages: Record<string, number> = {};

      for (const e of events) {
        const dateStr = ymdKst(new Date(e.ts));
        if (!dailyMap.has(dateStr)) {
          dailyMap.set(dateStr, { views: 0, sids: new Set() });
        }
        const day = dailyMap.get(dateStr)!;
        day.views++;
        day.sids.add(e.sid);

        allSids.add(e.sid);
        if (!sidDays.has(e.sid)) sidDays.set(e.sid, new Set());
        sidDays.get(e.sid)?.add(dateStr);

        // Funnel mapping
        if (funnelCounts[e.name]) {
          funnelCounts[e.name].add(e.sid);
        } else if (funnelCounts[e.type]) {
          funnelCounts[e.type].add(e.sid);
        }

        // Scene / section dwell
        if (e.type === "scene_view" || e.type === "section_view") {
          const sceneName = (e.props?.scene as string) || (e.props?.section as string) || e.name;
          const dwell = Number(e.props?.dwellMs || 0);
          const curr = sceneDwell.get(sceneName) ?? { views: 0, totalDwellMs: 0 };
          curr.views++;
          curr.totalDwellMs += dwell;
          sceneDwell.set(sceneName, curr);
        }

        // Sources
        const ref = String(e.props?.referrer || "");
        const utm = e.props?.utm_source;
        if (utm) sourceCounts.utm++;
        else if (ref.includes("coway") || ref.includes("partner")) sourceCounts.referral++;
        else if (e.props?.viaShare || e.props?.shareToken) sourceCounts.share++;
        else sourceCounts.direct++;

        // Devices
        if (e.ua_class === "mobile") devices.mobile++;
        else if (e.ua_class === "bot") devices.bot++;
        else devices.desktop++;

        // Languages
        const lang = (e.props?.lang as string) || "ko";
        languages[lang] = (languages[lang] ?? 0) + 1;
      }

      // Revisit rate (서로 다른 날짜 2개 이상에 방문한 sid / 전체 sid)
      let repeatVisitors = 0;
      for (const days of Array.from(sidDays.values())) {
        if (days.size >= 2) repeatVisitors++;
      }
      const revisitRate = allSids.size > 0 ? Math.round((repeatVisitors / allSids.size) * 100) : 0;

      const dailyList = Array.from(dailyMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, val]) => ({
          date,
          views: val.views,
          uniqueVisitors: val.sids.size,
        }));

      const topScenes = Array.from(sceneDwell.entries())
        .map(([name, val]) => ({
          name,
          views: val.views,
          avgDwellSec: val.views > 0 ? Math.round(val.totalDwellMs / val.views / 1000) : 0,
        }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 10);

      const funnelStages =
        input.app === "customer"
          ? ["page_view", "showroom", "product_sheet", "consult_open", "consult_submit"]
          : ["page_view", "apply_start", "apply_submit"];

      const baseCount = funnelCounts[funnelStages[0]]?.size || 1;
      const funnel = funnelStages.map((stage) => {
        const count = funnelCounts[stage]?.size || 0;
        const conversionRate = Math.round((count / baseCount) * 100);
        return { stage, count, conversionRate };
      });

      const summaryResult = {
        app: input.app,
        totalEvents: events.length,
        uniqueVisitors: allSids.size,
        revisitRate,
        daily: dailyList,
        funnel,
        topScenes,
        sources: sourceCounts,
        devices,
        languages,
      };

      summaryCache.set(cacheKey, { data: summaryResult, cachedAt: now });
      return summaryResult;
    }),
});
