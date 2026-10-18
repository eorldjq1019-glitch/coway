export function parseImageFilename(url) {
  if (typeof url !== "string") return { filename: "", base: "", ext: "" };
  try {
    const clean = url.split("?")[0].split("#")[0];
    let filename = clean.split("/").filter(Boolean).pop() || "";
    try {
      filename = decodeURIComponent(filename);
    } catch {}
    const lastDot = filename.lastIndexOf(".");
    const ext = lastDot >= 0 ? filename.slice(lastDot + 1).toLowerCase() : "";
    const base = (lastDot >= 0 ? filename.slice(0, lastDot) : filename).toLowerCase();
    return { filename: filename.toLowerCase(), base, ext };
  } catch {
    return { filename: "", base: "", ext: "" };
  }
}

export function filterDetailImages(urls) {
  if (!Array.isArray(urls) || urls.length === 0) {
    return { kept: [], removed: [] };
  }

  const parsedList = urls.map((url) => ({
    url,
    ...parseImageFilename(url),
  }));

  const allBases = new Set(parsedList.map((p) => p.base));
  const kept = [];
  const removed = [];

  for (const item of parsedList) {
    const { url, filename, base } = item;

    // 1. 화살표: 이름이 prev·next 이거나 slide-prev·slide-next·arrow 포함
    const isArrow =
      base === "prev" ||
      base === "next" ||
      filename.includes("slide-prev") ||
      filename.includes("slide-next") ||
      filename.includes("arrow");
    if (isArrow) {
      removed.push({ url, reason: "화살표" });
      continue;
    }

    // 2. 버튼: -btn·_btn·btn0N·modal-btn
    const isBtn =
      filename.includes("-btn") ||
      filename.includes("_btn") ||
      filename.includes("modal-btn") ||
      /btn0\d/i.test(filename);
    if (isBtn) {
      removed.push({ url, reason: "버튼" });
      continue;
    }

    // 3. 앱 배지: appstore·googleplay·app-store·play-store
    const isAppBadge =
      filename.includes("appstore") ||
      filename.includes("googleplay") ||
      filename.includes("app-store") ||
      filename.includes("play-store");
    if (isAppBadge) {
      removed.push({ url, reason: "앱 배지" });
      continue;
    }

    // 4. 미리보기: -thum·-thumb·_thum (단 같은 이름의 큰 판이 목록에 있을 때만)
    const thumbMatch = /^(.*?)(?:[-_]thumb?)$/i.exec(base);
    if (thumbMatch && thumbMatch[1] && allBases.has(thumbMatch[1])) {
      removed.push({ url, reason: "작은 미리보기" });
      continue;
    }

    // 5. 모바일판: X-m.ext·X_m.ext 이고 같은 목록에 X.ext(확장자 무관)가 있으면
    const mMatch = /^(.*?)[-_]m$/i.exec(base);
    if (mMatch && mMatch[1] && allBases.has(mMatch[1])) {
      removed.push({ url, reason: "모바일 중복" });
      continue;
    }

    // 6. 아이콘: icon·ico_·ico-
    const isIcon =
      filename.includes("icon") ||
      filename.includes("ico_") ||
      filename.includes("ico-");
    if (isIcon) {
      removed.push({ url, reason: "아이콘" });
      continue;
    }

    kept.push(url);
  }

  // 0장 보호: 남는 게 0장이면 원래 목록 유지하고 경고(제품 상세가 비지 않게)
  if (kept.length === 0 && urls.length > 0) {
    console.warn(`[detailImageFilter] 경고: 필터 후 이미지가 0장이어서 원래 목록(${urls.length}장)을 유지합니다.`);
    return { kept: [...urls], removed: [] };
  }

  return { kept, removed };
}
