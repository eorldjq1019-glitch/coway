import { GoogleAuth } from "google-auth-library";

export async function createMonitoringClient() {
  const auth = new GoogleAuth({
    scopes: ["https://www.googleapis.com/auth/monitoring.read"],
  });
  return auth.getClient();
}

/**
 * Cloud Monitoring read-only metric fetcher
 * Note: Only performs GET requests. Execution requires owner approval.
 */
export async function readWriteCounts({
  authClient,
  days = 7,
  projectId = "coway-2026",
  now = new Date(),
} = {}) {
  const client = authClient || (await createMonitoringClient());
  const startTime = new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
  const endTime = now.toISOString();

  let pageToken = null;
  let totalWrites = 0;
  const labelsSeen = [];

  try {
    do {
      const params = {
        filter: 'metric.type="firestore.googleapis.com/document/write_count"',
        "interval.startTime": startTime,
        "interval.endTime": endTime,
        "aggregation.perSeriesAligner": "ALIGN_SUM",
      };
      if (pageToken) params.pageToken = pageToken;

      const res = await client.request({
        url: `https://monitoring.googleapis.com/v3/projects/${projectId}/timeSeries`,
        method: "GET",
        params,
      });

      const seriesList = res.data?.timeSeries || [];
      for (const series of seriesList) {
        if (series.metric?.labels) {
          labelsSeen.push(series.metric.labels);
        }
        const points = series.points || [];
        for (const pt of points) {
          const val = Number.parseInt(pt.value?.int64Value ?? pt.value?.doubleValue ?? 0, 10);
          if (!Number.isNaN(val)) {
            totalWrites += val;
          }
        }
      }
      pageToken = res.data?.nextPageToken || null;
    } while (pageToken);

    return {
      totalWrites,
      labels: labelsSeen,
      error: null,
    };
  } catch (err) {
    return {
      totalWrites: null,
      labels: [],
      error: err.message || "Failed to read write counts from Cloud Monitoring",
    };
  }
}
