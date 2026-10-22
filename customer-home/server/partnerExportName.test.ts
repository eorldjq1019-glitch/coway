import { describe, expect, it, vi, beforeEach } from "vitest";

const mockGet = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => ({
      _colName: name,
      doc: (id: string) => ({
        _isDoc: true,
        _colName: name,
        id,
        get: async () => mockGet(name, id),
      }),
    }),
  },
}));

vi.mock("./db/leadCrypto.js", () => ({
  decryptLeadField: (val: string, _isPhone?: boolean) => {
    if (val === "encrypted_name") return "홍길동";
    return val;
  },
}));

import { csvCell, getPartnerLabel, getPartnerRealName } from "./db/partnerExportName.js";

describe("partnerExportName tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("csvCell tests", () => {
    expect(csvCell('김"철수')).toBe('"김""철수"');
    expect(csvCell(null)).toBe('""');
    expect(csvCell(undefined)).toBe('""');
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('a"b')).toBe('"a""b"');
    expect(csvCell("일반이름")).toBe('"일반이름"');
    expect(csvCell(123)).toBe('"123"');
    expect(csvCell("=SUM(1+1)")).toBe(`"'=SUM(1+1)"`);
    expect(csvCell("+1")).toBe(`"'+1"`);
    expect(csvCell("-1")).toBe(`"'-1"`);
    expect(csvCell("@x")).toBe(`"'@x"`);
    expect(csvCell("\tx")).toBe(`"'\tx"`);
    expect(csvCell("\rx")).toBe(`"'\rx"`);
  });

  it("getPartnerLabel tests", async () => {
    mockGet.mockImplementation(async (col: string, id: string) => {
      if (col === "referralCodes" && id === "code1") {
        return { exists: true, data: () => ({ partnerName: "김*수" }) };
      }
      return { exists: false };
    });

    const res1 = await getPartnerLabel("code1");
    expect(res1).toBe("김*수");

    const res2 = await getPartnerLabel("none");
    expect(res2).toBe("파트너");
  });

  it("getPartnerRealName tests", async () => {
    expect(await getPartnerRealName(null)).toBe(null);

    mockGet.mockImplementation(async (col: string, id: string) => {
      if (col === "consultationRequests" && id === "cid1") {
        return { exists: true, data: () => ({ name: "encrypted_name" }) };
      }
      return { exists: false };
    });

    const res = await getPartnerRealName("cid1");
    expect(res).toBe("홍길동");
  });
});
