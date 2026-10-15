/**
 * officialColorPhotos.mjs
 * 순수 함수 모듈: 공식몰 색상 옵션 파싱, 색상 비교, R2 키 생성, 누락 색상 탐색 등
 */

/**
 * 색상명 정규화 (공백 제거, 소문자화)
 * @param {string|null|undefined} s
 * @returns {string}
 */
export function normColor(s) {
  if (!s || typeof s !== "string") return "";
  return s.replace(/\s+/g, "").toLowerCase();
}

/**
 * optnattrfunc 문자열에서 색상명 추출 (쉼표로 나눈 뒤 마지막 값)
 * @param {string|null|undefined} optnattrfunc
 * @returns {string|null}
 */
export function colorFromAttr(optnattrfunc) {
  if (!optnattrfunc || typeof optnattrfunc !== "string") return null;
  const parts = optnattrfunc.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;
  const last = parts[parts.length - 1];
  return last || null;
}

/**
 * 파일명/키에 안전한 문자열 변환
 * 한글·영문·숫자는 유지, 공백은 -, 그 외 문자는 제거, 연속 - 하나로, 앞뒤 - 제거
 * @param {string|null|undefined} s
 * @returns {string}
 */
export function safeKeyPart(s) {
  if (!s || typeof s !== "string") return "";
  return s
    .replace(/[^\uAC00-\uD7A3\u3131-\u318Ea-zA-Z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * R2 경로 키 생성
 * @param {string} catSlug
 * @param {string} pDir
 * @param {string} productName
 * @param {string} colorName
 * @returns {{ full: string, thumb: string }}
 */
export function buildKeys(catSlug, pDir, productName, colorName) {
  const safeProd = safeKeyPart(productName);
  const safeColor = safeKeyPart(colorName);
  const baseName = `${safeProd}_${safeColor}`;
  return {
    full: `products/${catSlug}/${pDir}/${baseName}.full.webp`,
    thumb: `products/${catSlug}/${pDir}/${baseName}.thumb.webp`,
  };
}

/**
 * 공식 옵션 중 매니페스트 제품에 누락된 색상 목록 탐색
 * @param {object} manifestProduct
 * @param {Array<object>} officialOptions
 * @returns {Array<{ colorName: string, modelCode: string, sourceUrl: string, optno: number|string }>}
 */
export function findMissingColors(manifestProduct, officialOptions) {
  if (!officialOptions || !Array.isArray(officialOptions)) return [];
  const existingImages = (manifestProduct && Array.isArray(manifestProduct.images)) ? manifestProduct.images : [];
  const existingNormColors = new Set(
    existingImages
      .map((img) => normColor(img.colorName))
      .filter(Boolean)
  );

  const missing = [];
  const seenNormColors = new Set();

  for (const opt of officialOptions) {
    if (opt.optexporefl !== "Y") continue;

    const rawColor = colorFromAttr(opt.optnattrfunc);
    if (!rawColor) continue;

    const normalized = normColor(rawColor);
    if (!normalized) continue;

    // 이미 매니페스트에 존재하거나, 이번 탐색 중 이미 추가된 색상이면 건너뜀
    if (existingNormColors.has(normalized)) continue;
    if (seenNormColors.has(normalized)) continue;

    seenNormColors.add(normalized);
    missing.push({
      colorName: rawColor,
      modelCode: opt.modelno || "",
      sourceUrl: opt.saveimgloc || "",
      optno: opt.optno,
    });
  }

  return missing;
}

/**
 * pDir로 매니페스트 내 제품 탐색
 * images[0].full 의 세 번째 세그먼트(products/<catSlug>/<pDir>/...) 기준
 * @param {object} manifest
 * @param {string} pDir
 * @returns {{ catSlug: string, product: object, index: number } | null}
 */
export function findManifestProductByPDir(manifest, pDir) {
  if (!manifest || !manifest.categories || !pDir) return null;

  for (const [catSlug, catObj] of Object.entries(manifest.categories)) {
    if (!catObj || !Array.isArray(catObj.products)) continue;
    for (let index = 0; index < catObj.products.length; index++) {
      const prod = catObj.products[index];
      if (!prod.images || !Array.isArray(prod.images) || prod.images.length === 0) continue;
      const fullPath = prod.images[0].full || "";
      const segments = fullPath.split("/");
      // segments: ["products", catSlug, pDir, ...]
      if (segments.length >= 3 && segments[2] === pDir) {
        return { catSlug, product: prod, index };
      }
    }
  }

  return null;
}
