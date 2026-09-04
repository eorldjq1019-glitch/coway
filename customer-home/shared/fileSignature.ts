/**
 * 파일 시그니처(Magic Bytes) 검증 및 안전한 파일명 생성 유틸리티
 * 200줄 단일 책임 원칙 준수
 */

export type AllowedMimeType = "image/png" | "image/jpeg" | "image/webp" | "application/pdf";

export const ALLOWED_MIME_TYPES: readonly AllowedMimeType[] = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
] as const;

export const MIME_EXT_MAP: Record<AllowedMimeType, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
};

export class FileSignatureError extends Error {
  readonly code = "BAD_REQUEST";
  constructor(message: string) {
    super(message);
    this.name = "FileSignatureError";
  }
}

/**
 * Base64 앞부분 또는 전체 문자열을 바이트 배열로 변환
 */
export function decodeBase64Header(base64: string): Uint8Array {
  const clean = base64.replace(/^data:[^;]+;base64,/, "");
  if (typeof Buffer !== "undefined") {
    return Buffer.from(clean.slice(0, 64), "base64");
  }
  const binary = atob(clean.slice(0, 64));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * 버퍼 또는 바이트 배열의 앞 12바이트 매직 넘버를 검사하여 MIME 타입 판별
 */
export function detectFileSignature(bytes: Uint8Array): AllowedMimeType | null {
  if (!bytes || bytes.length < 3) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }

  // PDF: %PDF (25 50 44 46)
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  ) {
    return "application/pdf";
  }

  // WEBP: RIFF (bytes 0..3: 52 49 46 46) + WEBP (bytes 8..11: 57 45 42 50)
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export interface ValidatedFileResult {
  detectedMime: AllowedMimeType;
  safeFileName: string;
  buffer: Buffer;
}

/**
 * 업로드 파일의 매직바이트, 선언 MIME 타입, 파일명 규칙 검증 및 안전한 확장자 부여
 */
export function validateUploadFile(params: {
  base64: string;
  declaredMime: string;
  fileName: string;
  allowedMimes?: readonly AllowedMimeType[];
}): ValidatedFileResult {
  const { base64, declaredMime, fileName, allowedMimes = ALLOWED_MIME_TYPES } = params;

  // 1. 파일명 유효성 검증 (/^[\w.-]{1,120}$/)
  if (!fileName || !/^[\w.-]{1,120}$/.test(fileName)) {
    throw new FileSignatureError("파일명은 1~120자의 영문, 숫자, ., _, - 만 사용할 수 있습니다.");
  }

  // 2. Base64 디코딩
  const cleanBase64 = base64.replace(/^data:[^;]+;base64,/, "");
  const buffer = Buffer.from(cleanBase64, "base64");
  if (buffer.length < 3) {
    throw new FileSignatureError("업로드된 파일 데이터가 너무 작거나 유효하지 않습니다.");
  }

  // 3. 매직바이트 판별
  const detectedMime = detectFileSignature(buffer);
  if (!detectedMime || !allowedMimes.includes(detectedMime)) {
    throw new FileSignatureError("허용되지 않는 파일 포맷이거나 파일 시그니처가 변조되었습니다.");
  }

  // 4. 선언 MIME 타입과 일치 여부 확인
  if (declaredMime !== detectedMime) {
    throw new FileSignatureError(
      `선언된 파일 형식(${declaredMime})과 실제 파일 시그니처(${detectedMime})가 일치하지 않습니다.`
    );
  }

  // 5. 서버 측 안전한 확장자 및 파일명 결정
  const targetExt = MIME_EXT_MAP[detectedMime];
  const lastDot = fileName.lastIndexOf(".");
  const stem = lastDot > 0 ? fileName.slice(0, lastDot) : fileName;
  const safeStem = stem.replace(/[^\w.-]/g, "") || "upload";
  const safeFileName = `${safeStem.slice(0, 100)}${targetExt}`;

  return {
    detectedMime,
    safeFileName,
    buffer,
  };
}
