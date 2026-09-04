import { describe, expect, it, vi, beforeEach } from "vitest";

const mockGet = vi.fn();
const mockSet = vi.fn();
const mockAdd = vi.fn();
const mockDelete = vi.fn();

let queryObj: any;
queryObj = {
  where: vi.fn(() => queryObj),
  get: mockGet,
};

const mockDoc = vi.fn((id?: string) => ({
  set: mockSet,
  delete: mockDelete,
}));

const mockCollection = vi.fn((name: string) => ({
  ...queryObj,
  doc: mockDoc,
  add: mockAdd,
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => mockCollection(name),
  },
}));

import { listContent, upsertContent } from "./db/partnerContent.js";
import {
  contentTypeSchema,
  contentInputSchema,
  deleteContent,
} from "./db/partnerContentSchemas.js";

describe("partnerContent: FAQ & Testimonial CRUD", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Schema Validation", () => {
    it("validates that contentTypeSchema includes faq and testimonial", () => {
      expect(contentTypeSchema.safeParse("faq").success).toBe(true);
      expect(contentTypeSchema.safeParse("testimonial").success).toBe(true);
    });

    it("validates valid FAQ content input", () => {
      const faqInput = {
        contentType: "faq" as const,
        title: "자주 묻는 질문 1",
        category: "활동/수수료",
        question: "파트너스 활동 시간은 어떻게 되나요?",
        answer: "원하시는 시간에 자유롭게 활동 가능합니다.",
        sortOrder: 1,
        published: true,
      };
      const parsed = contentInputSchema.safeParse(faqInput);
      expect(parsed.success).toBe(true);
    });

    it("validates valid Testimonial content input with consentRecordedAt", () => {
      const testimonialInput = {
        contentType: "testimonial" as const,
        title: "직장인 파트너 후기",
        name: "김*수",
        role: "직장인 파트너",
        quote: "퇴근 후 1시간으로 충분해요.",
        asOf: "2026-09",
        consentRecordedAt: new Date("2026-09-01"),
        published: true,
      };
      const parsed = contentInputSchema.safeParse(testimonialInput);
      expect(parsed.success).toBe(true);
    });
  });

  describe("CRUD Operations", () => {
    it("목록 조회: listContent returns items for faq and testimonial", async () => {
      mockGet.mockResolvedValueOnce({
        docs: [
          {
            id: "faq-1",
            data: () => ({
              contentType: "faq",
              title: "파트너스 수수료 안내",
              question: "수수료는 언제 정산되나요?",
              answer: "매월 15일에 입금됩니다.",
              published: true,
              sortOrder: 1,
            }),
          },
        ],
      });

      const items = await listContent("faq", "ko");
      expect(items).toHaveLength(1);
      expect(items[0].id).toBe("faq-1");
      expect(items[0].title).toBe("파트너스 수수료 안내");
    });

    it("생성: upsertContent adds new FAQ content item", async () => {
      mockAdd.mockResolvedValueOnce({ id: "new-faq-id" });

      const newId = await upsertContent({
        contentType: "faq",
        title: "지원 자격 안내",
        question: "누구나 참여 가능한가요?",
        answer: "만 19세 이상이면 누구나 지원할 수 있습니다.",
        published: true,
        sortOrder: 0,
      });

      expect(newId).toBe("new-faq-id");
      expect(mockAdd).toHaveBeenCalledTimes(1);
    });

    it("수정: upsertContent updates existing testimonial content item", async () => {
      mockSet.mockResolvedValueOnce(undefined);

      const updatedId = await upsertContent({
        id: "existing-testimonial-id",
        contentType: "testimonial",
        title: "수정된 후기",
        name: "이*영",
        role: "주부 파트너",
        quote: "주말에 틈틈이 활동해요.",
        asOf: "2026-09",
        published: true,
      });

      expect(updatedId).toBe("existing-testimonial-id");
      expect(mockDoc).toHaveBeenCalledWith("existing-testimonial-id");
      expect(mockSet).toHaveBeenCalledTimes(1);
    });

    it("삭제: deleteContent removes document from firestore", async () => {
      mockDelete.mockResolvedValueOnce(undefined);

      await deleteContent("target-content-id");
      expect(mockDoc).toHaveBeenCalledWith("target-content-id");
      expect(mockDelete).toHaveBeenCalledTimes(1);
    });
  });
});
