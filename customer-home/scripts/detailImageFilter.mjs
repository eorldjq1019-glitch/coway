export function parseImageFilename(url) {
  if (typeof url !== "string") return { filename: "", base: "", ext: "", dir: "" };
  try {
    const clean = url.split("?")[0].split("#")[0];
    const lastSlash = clean.lastIndexOf("/");
    const dir = lastSlash >= 0 ? clean.slice(0, lastSlash).toLowerCase() : "";
    let filename = clean.split("/").filter(Boolean).pop() || "";
    try {
      filename = decodeURIComponent(filename);
    } catch {}
    const lastDot = filename.lastIndexOf(".");
    const ext = lastDot >= 0 ? filename.slice(lastDot + 1).toLowerCase() : "";
    const base = (lastDot >= 0 ? filename.slice(0, lastDot) : filename).toLowerCase();
    return { filename: filename.toLowerCase(), base, ext, dir };
  } catch {
    return { filename: "", base: "", ext: "", dir: "" };
  }
}

export function getMobilePairInfo(item) {
  const suffixMatch = /^(.*?)[-_]m$/i.exec(item.base);
  if (suffixMatch && suffixMatch[1]) return { isMobile: true, pcBase: suffixMatch[1] };
  const prefixMatch = /^m_(.+)$/i.exec(item.base);
  if (prefixMatch && prefixMatch[1]) return { isMobile: true, pcBase: prefixMatch[1] };
  return { isMobile: false, pcBase: null };
}

export function getButtonPrefix(base) {
  if (typeof base !== "string" || !base) return null;
  const match = /^(.*?)(?:[-_]btn(?:[-_]?\d+)?|btn0\d+|btn\d+)$/i.exec(base);
  if (!match) return null;
  const prefix = match[1].replace(/[-_]+$/, "");
  return prefix || null;
}

function checkJunk(item, allBases, nonButtonBases) {
  const { filename, base } = item;
  // 1. 화살표
  if (
    base === "prev" ||
    base === "next" ||
    filename.includes("slide-prev") ||
    filename.includes("slide-next") ||
    filename.includes("arrow")
  ) {
    return "화살표";
  }

  // 2. 버튼
  const btnPrefix = getButtonPrefix(base);
  if (btnPrefix && nonButtonBases.some((b) => b.startsWith(btnPrefix))) {
    return "버튼";
  }

  // 3. 앱 배지
  if (
    filename.includes("appstore") ||
    filename.includes("googleplay") ||
    filename.includes("app-store") ||
    filename.includes("play-store")
  ) {
    return "앱 배지";
  }

  // 4. 미리보기
  const thumbMatch = /^(.*?)(?:[-_]thumb?)$/i.exec(base);
  if (thumbMatch && thumbMatch[1] && allBases.has(thumbMatch[1])) {
    return "작은 미리보기";
  }

  // 5. 아이콘
  if (
    filename.includes("icon") ||
    filename.includes("ico_") ||
    filename.includes("ico-")
  ) {
    return "아이콘";
  }

  return null;
}

export function filterDetailImages(urls) {
  if (!Array.isArray(urls) || urls.length === 0) {
    return { kept: [], removed: [] };
  }

  const parsedList = urls.map((url) => ({ url, ...parseImageFilename(url) }));
  const allBases = new Set(parsedList.map((p) => p.base));
  const nonButtonBases = parsedList.filter((p) => !getButtonPrefix(p.base)).map((p) => p.base);
  const kept = [];
  const removed = [];

  for (const item of parsedList) {
    const junkReason = checkJunk(item, allBases, nonButtonBases);
    if (junkReason) {
      removed.push({ url: item.url, reason: junkReason });
      continue;
    }
    const mMatch = /^(.*?)[-_]m$/i.exec(item.base);
    if (mMatch && mMatch[1] && allBases.has(mMatch[1])) {
      removed.push({ url: item.url, reason: "모바일 중복" });
      continue;
    }
    kept.push(item.url);
  }

  if (kept.length === 0 && urls.length > 0) {
    console.warn(`[detailImageFilter] 경고: 필터 후 이미지가 0장이어서 원래 목록(${urls.length}장)을 유지합니다.`);
    return { kept: [...urls], removed: [] };
  }
  return { kept, removed };
}

export function splitDetailImages(urls) {
  if (!Array.isArray(urls) || urls.length === 0) {
    return { pc: [], mobile: [], removed: [] };
  }

  const parsedList = urls.map((url) => ({ url, ...parseImageFilename(url) }));
  const allBases = new Set(parsedList.map((p) => p.base));
  const nonButtonBases = parsedList.filter((p) => !getButtonPrefix(p.base)).map((p) => p.base);
  const kept = [];
  const removed = [];

  for (const item of parsedList) {
    const junkReason = checkJunk(item, allBases, nonButtonBases);
    if (junkReason) {
      removed.push({ url: item.url, reason: junkReason });
    } else {
      kept.push(item);
    }
  }

  if (kept.length === 0 && urls.length > 0) {
    console.warn(`[detailImageFilter] 경고: 필터 후 이미지가 0장이어서 원래 목록(${urls.length}장)을 유지합니다.`);
    return { pc: [...urls], mobile: [], removed: [] };
  }

  const hasMobile = kept.some((item) => getMobilePairInfo(item).isMobile);
  if (!hasMobile) {
    return { pc: kept.map((item) => item.url), mobile: [], removed };
  }

  const pcKeys = new Set(
    kept.filter((p) => !getMobilePairInfo(p).isMobile).map((p) => `${p.dir}/${p.base}`)
  );
  const mobileByPcKey = new Map();
  for (const item of kept) {
    const mob = getMobilePairInfo(item);
    if (mob.isMobile) {
      const key = `${item.dir}/${mob.pcBase}`;
      if (pcKeys.has(key) && !mobileByPcKey.has(key)) {
        mobileByPcKey.set(key, item);
      }
    }
  }

  const pc = [];
  const mobile = [];

  for (const item of kept) {
    const mob = getMobilePairInfo(item);
    if (!mob.isMobile) {
      pc.push(item.url);
      const pairedMobile = mobileByPcKey.get(`${item.dir}/${item.base}`);
      mobile.push(pairedMobile ? pairedMobile.url : item.url);
    } else {
      const isPaired = pcKeys.has(`${item.dir}/${mob.pcBase}`);
      if (!isPaired) {
        pc.push(item.url);
        mobile.push(item.url);
      }
    }
  }

  return { pc, mobile, removed };
}

