import { describe, expect, it } from "vitest";
import {
  detectFileSignature,
  FileSignatureError,
  validateUploadFile,
} from "./fileSignature.js";

describe("M34e: 파일 매직바이트 및 서명 검증 (fileSignature.test.ts)", () => {
  // 1. Valid PNG
  const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  const pngBase64 = pngBytes.toString("base64");

  // 2. Valid JPEG
  const jpegBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
  const jpegBase64 = jpegBytes.toString("base64");

  // 3. Valid WEBP: RIFF + 4 bytes + WEBP
  const webpBytes = Buffer.from([
    0x52, 0x49, 0x46, 0x46, // RIFF
    0x24, 0x00, 0x00, 0x00, // length
    0x57, 0x45, 0x42, 0x50, // WEBP
    0x56, 0x50, 0x38, 0x20, // VP8
  ]);
  const webpBase64 = webpBytes.toString("base64");

  // 4. Valid PDF: %PDF
  const pdfBytes = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0xd0, 0xd4]);
  const pdfBase64 = pdfBytes.toString("base64");

  // 4종 정상 케이스
  it("케이스 1: PNG 파일 시그니처 및 확장자 정규화 검증", () => {
    expect(detectFileSignature(pngBytes)).toBe("image/png");
    const res = validateUploadFile({
      base64: pngBase64,
      declaredMime: "image/png",
      fileName: "sample-image.png",
    });
    expect(res.detectedMime).toBe("image/png");
    expect(res.safeFileName).toBe("sample-image.png");
  });

  it("케이스 2: JPEG 파일 시그니처 및 확장자 정규화 검증", () => {
    expect(detectFileSignature(jpegBytes)).toBe("image/jpeg");
    const res = validateUploadFile({
      base64: jpegBase64,
      declaredMime: "image/jpeg",
      fileName: "photo_test.jpeg",
    });
    expect(res.detectedMime).toBe("image/jpeg");
    expect(res.safeFileName).toBe("photo_test.jpg");
  });

  it("케이스 3: WEBP 파일 시그니처 및 확장자 정규화 검증", () => {
    expect(detectFileSignature(webpBytes)).toBe("image/webp");
    const res = validateUploadFile({
      base64: webpBase64,
      declaredMime: "image/webp",
      fileName: "banner.webp",
    });
    expect(res.detectedMime).toBe("image/webp");
    expect(res.safeFileName).toBe("banner.webp");
  });

  it("케이스 4: PDF 파일 시그니처 및 확장자 정규화 검증", () => {
    expect(detectFileSignature(pdfBytes)).toBe("application/pdf");
    const res = validateUploadFile({
      base64: pdfBase64,
      declaredMime: "application/pdf",
      fileName: "registration.pdf",
    });
    expect(res.detectedMime).toBe("application/pdf");
    expect(res.safeFileName).toBe("registration.pdf");
  });

  // 4종 비정상 / 위변조 케이스
  it("케이스 5: 선언은 PNG지만 실제 파일이 JPEG 바이트인 경우 거부", () => {
    expect(() =>
      validateUploadFile({
        base64: jpegBase64,
        declaredMime: "image/png",
        fileName: "fake.png",
      })
    ).toThrow(FileSignatureError);
  });

  it("케이스 6: 무작위 바이너리 데이터(변조) 업로드 시 거부", () => {
    const corruptBytes = Buffer.from([0x00, 0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77]);
    expect(() =>
      validateUploadFile({
        base64: corruptBytes.toString("base64"),
        declaredMime: "image/jpeg",
        fileName: "corrupt.jpg",
      })
    ).toThrow(FileSignatureError);
  });

  it("케이스 7: 선언은 PDF지만 실제 파일이 WEBP 바이트인 경우 거부", () => {
    expect(() =>
      validateUploadFile({
        base64: webpBase64,
        declaredMime: "application/pdf",
        fileName: "fake_doc.pdf",
      })
    ).toThrow(FileSignatureError);
  });

  it("케이스 8: 악의적인 파일 확장자(.exe) 위장 시 서버 확장자 강제 정규화 또는 파일명 검증", () => {
    // 유효한 JPEG 바이너리지만 파일명이 evil.exe 인 경우 -> safeFileName은 evil.jpg 로 서버가 교정
    const res = validateUploadFile({
      base64: jpegBase64,
      declaredMime: "image/jpeg",
      fileName: "evil.exe",
    });
    expect(res.safeFileName).toBe("evil.jpg");

    // 특수문자/경로조작 시도 파일명 거부
    expect(() =>
      validateUploadFile({
        base64: jpegBase64,
        declaredMime: "image/jpeg",
        fileName: "../../../etc/passwd",
      })
    ).toThrow(FileSignatureError);
  });
});
