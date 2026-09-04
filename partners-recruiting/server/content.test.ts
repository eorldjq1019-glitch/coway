import { describe, expect, it, vi, beforeEach } from "vitest";

const mockGet = vi.fn();
let queryObj: any;
queryObj = {
  where: vi.fn(() => queryObj),
  get: mockGet,
};
const mockCollection = vi.fn(() => queryObj);

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => mockCollection(name),
  },
}));

import { listContent } from "./db/content.js";
import { contentTypeSchema } from "./partnersSchemas.js";

describe("content: FAQ & Testimonials", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("validates that contentTypeSchema includes faq and testimonial", () => {
    expect(contentTypeSchema.safeParse("faq").success).toBe(true);
    expect(contentTypeSchema.safeParse("testimonial").success).toBe(true);
  });

  it("excludes testimonial from public listContent when consentRecordedAt is missing", async () => {
    mockGet.mockResolvedValueOnce({
      docs: [
        {
          id: "t-1",
          data: () => ({
            contentType: "testimonial",
            title: "활동 후기 1",
            name: "김*수",
            role: "직장인 파트너",
            quote: "퇴근 후 1시간으로 충분해요.",
            asOf: "2026-09",
            published: true,
            sortOrder: 1,
            consentRecordedAt: new Date("2026-09-01"),
          }),
        },
        {
          id: "t-2-no-consent",
          data: () => ({
            contentType: "testimonial",
            title: "활동 후기 2 (미동의)",
            name: "이*영",
            role: "주부 파트너",
            quote: "아침 시간에 좋아요.",
            asOf: "2026-09",
            published: true,
            sortOrder: 2,
            consentRecordedAt: null,
          }),
        },
      ],
    });

    const results = await listContent("testimonial", "ko", true);
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe("t-1");
    expect(results[0].consentRecordedAt).toBeDefined();
  });

  it("includes all testimonials when publishedOnly is false (admin mode)", async () => {
    mockGet.mockResolvedValueOnce({
      docs: [
        {
          id: "t-1",
          data: () => ({
            contentType: "testimonial",
            published: true,
            consentRecordedAt: new Date("2026-09-01"),
          }),
        },
        {
          id: "t-2",
          data: () => ({
            contentType: "testimonial",
            published: false,
            consentRecordedAt: null,
          }),
        },
      ],
    });

    const results = await listContent("testimonial", "ko", false);
    expect(results).toHaveLength(2);
  });
});
