import { describe, expect, it, vi } from "vitest";
import { createConsultationCore } from "./consultationCore.js";

function findUndefinedPaths(val: unknown, currentPath = "root"): string[] {
  if (val === undefined) {
    return [currentPath];
  }
  if (val === null || typeof val !== "object") {
    return [];
  }
  if (val instanceof Date) {
    return [];
  }
  const errors: string[] = [];
  if (Array.isArray(val)) {
    val.forEach((item, idx) => {
      errors.push(...findUndefinedPaths(item, `${currentPath}[${idx}]`));
    });
    return errors;
  }
  const record = val as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    const propVal = record[key];
    if (propVal === undefined) {
      errors.push(`${currentPath}.${key}`);
    } else {
      errors.push(...findUndefinedPaths(propVal, `${currentPath}.${key}`));
    }
  }
  return errors;
}

describe("consultationCore 뿌리 방어 검증", () => {
  it("quoteSnapshot.specialCode가 undefined인 입력을 받아도 Firestore 전달 페이로드에 undefined가 1건도 없어야 한다", async () => {
    let capturedDoc: any = null;
    const mockCreateRequest = vi.fn(async (docData: any) => {
      capturedDoc = docData;
      return "test-consultation-id-1";
    });

    const input = {
      idempotencyKey: "test-idemp-12345",
      name: "고객명",
      phone: "010-9876-5432",
      preferredAt: new Date(Date.now() + 86400000).toISOString(),
      quoteSnapshot: {
        rulesVersion: 1,
        channel: "general" as const,
        specialCode: undefined,
        monthlyFee: 32900,
        items: [
          { productId: "water-icon-1", term: 60, careType: "self", monthlyFee: undefined },
        ],
      },
      specialCode: undefined,
    };

    const res = await createConsultationCore(input as any, {
      createConsultationRequest: mockCreateRequest,
    });

    expect(res.id).toBe("test-consultation-id-1");
    expect(mockCreateRequest).toHaveBeenCalledTimes(1);

    expect(capturedDoc).not.toBeNull();
    // 특판 코드 및 monthlyFee 키가 객체에서 완전히 제거되었는지 확인
    expect("specialCode" in capturedDoc).toBe(false);
    expect("specialCode" in capturedDoc.quoteSnapshot).toBe(false);
    expect("monthlyFee" in capturedDoc.quoteSnapshot.items[0]).toBe(false);

    // 재귀 순회 검사: 페이로드 전역에 undefined 값이 하나도 없어야 함
    const undefinedPaths = findUndefinedPaths(capturedDoc);
    expect(undefinedPaths).toEqual([]);
  });

  it("클라이언트에서 monthlyFee undefined가 올라와도 서버 stripUndefined가 안전하게 제거한다", async () => {
    let capturedDoc: any = null;
    const mockCreateRequest = vi.fn(async (docData: any) => {
      capturedDoc = docData;
      return "test-consultation-id-2";
    });

    const input = {
      idempotencyKey: "test-idemp-67890",
      name: "가격 미설정 제품 상담 고객",
      phone: "010-1111-2222",
      preferredAt: new Date(Date.now() + 86400000).toISOString(),
      quoteSnapshot: {
        rulesVersion: 1,
        channel: "general" as const,
        monthlyFee: undefined, // R2 시드 가격 없는 제품 대응
        items: [
          { productId: "p-no-price", monthlyFee: undefined },
        ],
      },
    };

    await createConsultationCore(input as any, {
      createConsultationRequest: mockCreateRequest,
    });

    expect(capturedDoc).not.toBeNull();
    expect("monthlyFee" in capturedDoc.quoteSnapshot).toBe(false);
    expect("monthlyFee" in capturedDoc.quoteSnapshot.items[0]).toBe(false);

    const undefinedPaths = findUndefinedPaths(capturedDoc);
    expect(undefinedPaths).toEqual([]);
  });

  it("consentVersion과 consentTextHash가 전달되면 그대로 저장되고 없으면 null로 저장된다", async () => {
    let capturedDoc: any = null;
    const mockCreateRequest = vi.fn(async (docData: any) => {
      capturedDoc = docData;
      return "test-consultation-consent-1";
    });

    await createConsultationCore({
      idempotencyKey: "test-consent-with-values",
      name: "동의고객",
      phone: "010-1234-5678",
      consentVersion: "1",
      consentTextHash: "abcdef123456",
    } as any, { createConsultationRequest: mockCreateRequest });

    expect(capturedDoc).not.toBeNull();
    expect(capturedDoc?.consentVersion).toBe("1");
    expect(capturedDoc?.consentTextHash).toBe("abcdef123456");

    await createConsultationCore({
      idempotencyKey: "test-consent-without-values",
      name: "미전달고객",
      phone: "010-1234-5678",
    } as any, { createConsultationRequest: mockCreateRequest });

    expect(capturedDoc?.consentVersion).toBeNull();
    expect(capturedDoc?.consentTextHash).toBeNull();
  });
});
