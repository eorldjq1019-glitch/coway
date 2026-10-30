import { describe, it, expect, vi, beforeEach } from "vitest";
import { readLegalDoc } from "./legalDocRead.js";
import { firestore } from "./_core/firestore.js";

vi.mock("./_core/firestore.js", () => {
  const getMock = vi.fn();
  const docMock = vi.fn(() => ({ get: getMock }));
  const collectionMock = vi.fn(() => ({ doc: docMock }));
  return {
    firestore: {
      collection: collectionMock,
      _mocks: { getMock, docMock, collectionMock },
    },
  };
});

describe("readLegalDoc", () => {
  const mocks = (firestore as any)._mocks;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("문서가 존재할 때 정상적으로 필드를 반환한다", async () => {
    mocks.getMock.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        title: "개인정보처리방침",
        contentMd: "## 제1조\n본문 내용",
        version: 2,
        effectiveDate: "2026-10-31",
      }),
    });

    const res = await readLegalDoc("privacy_policy");
    expect(res).toEqual({
      title: "개인정보처리방침",
      contentMd: "## 제1조\n본문 내용",
      version: 2,
      effectiveDate: "2026-10-31",
    });
    expect(mocks.collectionMock).toHaveBeenCalledWith("legal_docs");
    expect(mocks.docMock).toHaveBeenCalledWith("privacy_policy");
  });

  it("문서가 없을 때 null을 반환한다", async () => {
    mocks.getMock.mockResolvedValueOnce({
      exists: false,
      data: () => null,
    });

    const res = await readLegalDoc("terms_of_service");
    expect(res).toBeNull();
  });

  it("Firestore 읽기 중 예외가 발생해도 던지지 않고 null을 반환한다", async () => {
    mocks.getMock.mockRejectedValueOnce(new Error("Firestore connection failure"));

    const res = await readLegalDoc("privacy_policy");
    expect(res).toBeNull();
  });
});
