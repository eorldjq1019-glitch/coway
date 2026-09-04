export interface ParsedProductPath {
  category: string;
  categorySlug: string;
  subtype: string | null;
  product: string;
  productSlug: string;
  colorName: string;
  colorAbbr: string | null;
  modelCode: string;
  rawFileName: string;
}

const COLOR_ABBR_REGEX = /^[A-Za-z0-9]{1,4}$/;

const CATEGORY_MAP: Record<string, string> = {
  purifier: "purifier", "정수기": "purifier",
  air: "air", "공기청정기": "air",
  bidet: "bidet", "비데": "bidet",
  softener: "softener", "연수기": "softener",
  mattress: "mattress", "매트리스": "mattress",
  style: "style", "의류관리기": "style", "의류청정": "style", "의류청정기": "style",
  induction: "induction", "전기레인지": "induction", "인덕션": "induction", "전기레인지_인덕션": "induction",
  massage: "massage", "안마의자": "massage",
  humidifier: "humidifier", "가습기": "humidifier",
  dehumidifier: "dehumidifier", "제습기": "dehumidifier",
  aircon: "aircon", "에어컨": "aircon",
  "food-waste": "food-waste", "음식물처리기": "food-waste",
  onebody: "onebody", "일체형_원바디": "onebody", "일체형": "onebody", "원바디": "onebody",
  "massage-bed": "massage-bed", "안마베드_의료기기": "massage-bed", "안마베드": "massage-bed", "의료기기": "massage-bed",
  "bed-frame": "bed-frame", "프레임": "bed-frame", "침대프레임": "bed-frame", "침대 프레임": "bed-frame",
};

/**
 * 순수 JS SHA-1 구현체 (브라우저·Node 양방향 완벽 호환, RFC 3174 표준)
 */
function pureSha1(str: string): string {
  const utf8: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c < 0x80) utf8.push(c);
    else if (c < 0x800) { utf8.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f)); }
    else if (c < 0xd800 || c >= 0xe000) { utf8.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f)); }
    else {
      i++;
      const next = 0x10000 + (((c & 0x3ff) << 10) | (str.charCodeAt(i) & 0x3ff));
      utf8.push(0xf0 | (next >> 18), 0x80 | ((next >> 12) & 0x3f), 0x80 | ((next >> 6) & 0x3f), 0x80 | (next & 0x3f));
    }
  }
  const msgLen = utf8.length;
  utf8.push(0x80);
  while ((utf8.length % 64) !== 56) utf8.push(0);
  const bitLen = msgLen * 8;
  for (let i = 7; i >= 0; i--) utf8.push(Math.floor(bitLen / Math.pow(2, i * 8)) & 0xff);

  let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
  const w = new Array(80);

  for (let i = 0; i < utf8.length; i += 64) {
    for (let j = 0; j < 16; j++) w[j] = (utf8[i + j * 4] << 24) | (utf8[i + j * 4 + 1] << 16) | (utf8[i + j * 4 + 2] << 8) | (utf8[i + j * 4 + 3]);
    for (let j = 16; j < 80; j++) { const v = w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16]; w[j] = (v << 1) | (v >>> 31); }
    let a = h0, b = h1, c = h2, d = h3, e = h4;
    for (let j = 0; j < 80; j++) {
      let f = 0, k = 0;
      if (j < 20) { f = (b & c) | ((~b) & d); k = 0x5a827999; }
      else if (j < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
      else if (j < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
      else { f = b ^ c ^ d; k = 0xca62c1d6; }
      const temp = (((a << 5) | (a >>> 27)) + f + e + k + w[j]) | 0;
      e = d; d = c; c = ((b << 30) | (b >>> 2)) | 0; b = a; a = temp;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0;
  }
  return [h0, h1, h2, h3, h4].map((v) => (v >>> 0).toString(16).padStart(8, "0")).join("");
}

export function toDisplayName(name: string): string {
  if (!name) return "";
  let clean = name.normalize("NFC").trim();
  clean = clean.replace(/^[A-Z0-9]+_/, "");
  clean = clean.replace(/_/g, " ");
  return clean.replace(/\s+/g, " ").trim();
}

export function getCategorySlug(categoryName: string): string {
  const norm = (categoryName || "").normalize("NFC").trim();
  if (CATEGORY_MAP[norm]) return CATEGORY_MAP[norm];
  return norm.toLowerCase().replace(/[^a-z0-9_-]/g, "-").replace(/-+/g, "-");
}

export function toProductSlug(productName: string): string {
  const norm = (productName || "").normalize("NFC").trim();
  const hash = pureSha1(norm).slice(0, 8);
  return `p-${hash}`;
}

export function toColorSlug(colorName: string, colorAbbr?: string | null): string {
  if (colorAbbr && /^[a-zA-Z0-9_-]+$/.test(colorAbbr)) return colorAbbr.toLowerCase();
  const norm = (colorName || "").normalize("NFC").trim();
  if (/^[a-zA-Z0-9_\s-]+$/.test(norm)) {
    const slug = norm.toLowerCase().replace(/[\s_]+/g, "-").replace(/[^a-z0-9-]/g, "");
    if (slug) return slug;
  }
  const hash = pureSha1(norm).slice(0, 6);
  return `c-${hash}`;
}

export function sanitizeModelCode(code: string): string {
  return (code || "").normalize("NFC").trim().replace(/[\/\\]/g, "-").replace(/[^a-zA-Z0-9_-]/g, "");
}

export function toSlug(text: string): string {
  const norm = (text || "").normalize("NFC").trim();
  if (/[^\x00-\x7F]/.test(norm)) {
    const hash = pureSha1(norm).slice(0, 8);
    return `s-${hash}`;
  }
  return norm.toLowerCase().replace(/[\s_]+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

export function buildR2Key(params: {
  category: string;
  product: string;
  modelCode: string;
  colorName: string;
  colorAbbr?: string | null;
  size: "full" | "thumb";
}): string {
  const catSlug = getCategorySlug(params.category);
  const prodSlug = toProductSlug(params.product);
  const modelCode = sanitizeModelCode(params.modelCode);
  const colorSlug = toColorSlug(params.colorName, params.colorAbbr);
  return `products/${catSlug}/${prodSlug}/${modelCode}_${colorSlug}.${params.size}.webp`;
}

export function parseProductPath(relPath: string): ParsedProductPath | { error: string } {
  const normalized = relPath.replace(/\\/g, "/");
  const parts = normalized.split("/").filter(Boolean);
  if (parts.length < 3) return { error: `Invalid path depth (<3): ${relPath}` };

  const category = parts[0].normalize("NFC").trim();
  let subtype: string | null = null;
  let product = "";
  let rawFileName = "";

  if (parts.length >= 3 && !parts[parts.length - 1].includes("_") && parts[parts.length - 2].includes("_")) {
    rawFileName = `${parts[parts.length - 2]}/${parts[parts.length - 1]}`.normalize("NFC").trim();
    product = (parts.length >= 4 ? parts[parts.length - 3] : parts[1]).normalize("NFC").trim();
    if (parts.length >= 5) subtype = parts[1].normalize("NFC").trim();
  } else if (parts.length >= 4) {
    subtype = parts[1].normalize("NFC").trim();
    product = parts[2].normalize("NFC").trim();
    rawFileName = parts[parts.length - 1].normalize("NFC").trim();
  } else {
    product = parts[1].normalize("NFC").trim();
    rawFileName = parts[2].normalize("NFC").trim();
  }

  const base = rawFileName.replace(/\.png$/i, "").trim();
  const firstUnder = base.indexOf("_");
  if (firstUnder < 0) return { error: `No underscore separator in filename: ${rawFileName}` };

  const colorName = base.slice(0, firstUnder).trim();
  const rest = base.slice(firstUnder + 1).trim();
  let modelCode = rest;
  let colorAbbr: string | null = null;

  const lastSlash = rest.lastIndexOf("/");
  if (lastSlash > 0) {
    const candidateAfterSlash = rest.slice(lastSlash + 1).trim();
    if (COLOR_ABBR_REGEX.test(candidateAfterSlash)) {
      colorAbbr = candidateAfterSlash;
      modelCode = rest.slice(0, lastSlash).trim();
    }
  }

  const lastUnder = modelCode.lastIndexOf("_");
  if (lastUnder > 0 && !colorAbbr) {
    const candidateAbbr = modelCode.slice(lastUnder + 1).trim();
    if (COLOR_ABBR_REGEX.test(candidateAbbr)) {
      colorAbbr = candidateAbbr;
      modelCode = modelCode.slice(0, lastUnder).trim();
    }
  }

  modelCode = sanitizeModelCode(modelCode);
  return {
    category,
    categorySlug: getCategorySlug(category),
    subtype,
    product,
    productSlug: toProductSlug(product),
    colorName,
    colorAbbr,
    modelCode,
    rawFileName,
  };
}
