import { clearAllReadCache } from "../db/readCache.js";
import { clearMemo } from "../db/readMemo.js";
import { clearCache as clearAdminUsersCache } from "../db/admin.users.js";
import { clearMetricsCache } from "../db/metrics.js";
import { _resetMemoryCatalogCache } from "../db/catalogCache.js";
import { clearAnalyticsSummaryCache } from "../routers/analytics.js";
import { _resetMemoryPublicReadCache } from "../db/publicReadCache.js";
import { _resetOpsDashboardCacheForTests } from "../db/opsDashboardLoad.js";
import { _resetConversionFunnelCacheForTests } from "../db/catalogStats.js";
import { _resetSavingModeForTests } from "../capacity/savingMode.js";
import { _resetReadMeterForTests } from "./readMeter.js";

/**
 * Resets all in-memory server caches between QA route measurement runs
 * to guarantee that read budget tests measure uncached 'cold' execution cost.
 */
export function clearAllServerCaches(): void {
  // Core caches specified in PLAN
  clearAllReadCache();
  clearMemo();
  clearAdminUsersCache();
  clearMetricsCache();
  _resetMemoryCatalogCache();
  clearAnalyticsSummaryCache();

  // Additional discovered server module caches with existing reset functions
  _resetMemoryPublicReadCache();
  _resetOpsDashboardCacheForTests();
  _resetConversionFunnelCacheForTests();
  _resetSavingModeForTests();
  _resetReadMeterForTests();
}
