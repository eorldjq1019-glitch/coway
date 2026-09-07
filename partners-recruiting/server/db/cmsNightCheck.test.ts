import { describe, expect, it, vi, beforeEach } from "vitest";
import { OPERATOR_NOTIFICATIONS } from "../../shared/collections.js";

type MockDoc = { id: string; data: Record<string, unknown> };
const mockCollections: Record<string, MockDoc[]> = {
  [OPERATOR_NOTIFICATIONS]: [],
};

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => ({
      doc: (docId: string) => ({
        id: docId,
        get: async () => {
          const found = (mockCollections[colName] ?? []).find((d) => d.id === docId);
          return {
            exists: Boolean(found),
            id: docId,
            data: () => found?.data,
          };
        },
        set: async (data: Record<string, unknown>) => {
          if (!mockCollections[colName]) mockCollections[colName] = [];
          const idx = mockCollections[colName].findIndex((d) => d.id === docId);
          if (idx >= 0) {
            mockCollections[colName][idx].data = { ...data, id: docId };
          } else {
            mockCollections[colName].push({ id: docId, data: { ...data, id: docId } });
          }
        },
      }),
    }),
  },
}));

let mockSlides: unknown[] | null = [];
let mockCards: unknown[] | null = [];
let mockFaqs: unknown[] | null = [];
let mockCommission: { perUnitKrw: number | null } | null = null;
let mockBusinessInfo: Record<string, unknown> | null = null;
let mockHeroTopEarning: string | null = null;

vi.mock("./core.js", () => ({
  getSetting: async (key: string) => {
    if (key === "heroTopEarning") return mockHeroTopEarning;
    return "";
  },
}));

vi.mock("./settingsConfig.js", () => ({
  getBusinessInfo: async () => mockBusinessInfo,
  getCommissionConfig: async () => mockCommission,
}));

vi.mock("./frontendContent.js", () => ({
  listPublicHeroSlides: async () => mockSlides,
  listPublicCareerCards: async () => mockCards,
}));

vi.mock("./content.js", () => ({
  listContent: async () => mockFaqs,
}));

import {
  inspectRequiredCmsKeys,
  runCmsNightCheck,
  REQUIRED_CMS_KEYS,
} from "./cmsNightCheck.js";

describe("CMS Missing Night Check", () => {
  beforeEach(() => {
    mockCollections[OPERATOR_NOTIFICATIONS] = [];
    mockSlides = [];
    mockCards = [];
    mockFaqs = [];
    mockCommission = null;
    mockBusinessInfo = null;
    mockHeroTopEarning = null;
  });

  it("inspectRequiredCmsKeys returns all 6 keys when all are missing/empty", async () => {
    const missing = await inspectRequiredCmsKeys();
    expect(missing).toEqual(REQUIRED_CMS_KEYS);
  });

  it("inspectRequiredCmsKeys returns empty array when all keys are populated", async () => {
    mockSlides = [{ id: "slide-1" }];
    mockCards = [{ id: "card-1" }];
    mockFaqs = [{ id: "faq-1" }];
    mockCommission = { perUnitKrw: 50000 };
    mockBusinessInfo = { companyName: "코웨이" };
    mockHeroTopEarning = "5,000,000";

    const missing = await inspectRequiredCmsKeys();
    expect(missing).toEqual([]);
  });

  it("runCmsNightCheck creates operatorNotifications alert with 1-per-day limit", async () => {
    mockSlides = [{ id: "slide-1" }];
    // The other 5 are missing

    const result = await runCmsNightCheck("2026-09-07");
    expect(result.notified).toBe(true);
    expect(result.missingKeys).toContain("cards");
    expect(result.missingKeys).toContain("faqs");
    expect(result.missingKeys).toContain("commission");
    expect(result.missingKeys).toContain("businessInfo");
    expect(result.missingKeys).toContain("heroTopEarning");
    expect(result.missingKeys).not.toContain("slides");

    expect(mockCollections[OPERATOR_NOTIFICATIONS].length).toBe(1);
    const doc = mockCollections[OPERATOR_NOTIFICATIONS][0];
    expect(doc.id).toBe("cms_missing_2026-09-07");
    expect(doc.data.type).toBe("system");
    expect(doc.data.title).toContain("CMS");

    // Second run on the same day must not create another notification
    const secondRun = await runCmsNightCheck("2026-09-07");
    expect(secondRun.notified).toBe(false);
    expect(mockCollections[OPERATOR_NOTIFICATIONS].length).toBe(1);
  });

  it("runCmsNightCheck returns notified: false when no keys are missing", async () => {
    mockSlides = [{ id: "slide-1" }];
    mockCards = [{ id: "card-1" }];
    mockFaqs = [{ id: "faq-1" }];
    mockCommission = { perUnitKrw: 50000 };
    mockBusinessInfo = { companyName: "코웨이" };
    mockHeroTopEarning = "5,000,000";

    const result = await runCmsNightCheck("2026-09-07");
    expect(result.notified).toBe(false);
    expect(result.missingKeys).toEqual([]);
    expect(mockCollections[OPERATOR_NOTIFICATIONS].length).toBe(0);
  });
});
