let currentReads = {};

export function getUxReads() {
  return { ...currentReads };
}

export function resetUxReadsCollector() {
  currentReads = {};
}

export async function resetRouteReads(base, vp, theme) {
  if (vp !== "pc" || theme !== "light") return;
  try {
    await fetch(`${base}/api/__qa/reads/reset`, { method: "POST" });
  } catch {}
}

export async function recordRouteReads(base, vp, theme, routePath) {
  if (vp !== "pc" || theme !== "light") return;
  try {
    const res = await fetch(`${base}/api/__qa/reads`);
    if (res.ok) {
      const data = await res.json();
      currentReads[routePath] = {
        total: Number(data?.total || 0),
        byCollection: data?.byCollection && typeof data.byCollection === "object" ? data.byCollection : {},
      };
    }
  } catch {}
}
