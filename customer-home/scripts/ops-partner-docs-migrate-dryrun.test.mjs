import { describe, it, expect, vi } from "vitest";

describe("ops-partner-docs-migrate-dryrun", () => {
  it("3형식 분류(공개 도메인, /api/storage/, /assets/) 및 fileKey 복원", async () => {
    const { classifyDoc, dryRunMigratePartnerDocs } = await import("./ops-partner-docs-migrate-dryrun.mjs");

    const docs = [
      { id: "1", partnerId: "p1", fileUrl: "https://r2.domain.com/partner-docs/p1/id_123.jpg" },
      { id: "2", partnerId: "p1", fileUrl: "/api/storage/partner-docs/p1/bank_456.jpg?token=abc" },
      { id: "3", partnerId: "p1", fileUrl: "/assets/partner-docs/p1/tax_789.pdf" },
    ];

    const results = dryRunMigratePartnerDocs(docs);
    expect(results).toHaveLength(3);

    expect(results[0].status).toBe("복원");
    expect(results[0].fileKey).toBe("partner-docs…");

    expect(results[1].status).toBe("복원");
    expect(results[1].fileKey).toBe("partner-docs…");

    expect(results[2].status).toBe("복원");
    expect(results[2].fileKey).toBe("partner-docs…");
  });

  it("소유 불일치(다른 partnerId 및 p1x 유사 접두사)를 정확히 판별한다", async () => {
    const { classifyDoc } = await import("./ops-partner-docs-migrate-dryrun.mjs");

    const docDiff = { id: "10", partnerId: "p1", fileUrl: "https://pub.test/partner-docs/p2/secret.png" };
    const resDiff = classifyDoc(docDiff);
    expect(resDiff.status).toBe("소유 불일치");
    expect(resDiff.fileKey).toBe("partner-docs…");

    const docSimilar = { id: "11", partnerId: "p1", fileUrl: "/api/storage/partner-docs/p1x/secret.png" };
    const resSimilar = classifyDoc(docSimilar);
    expect(resSimilar.status).toBe("소유 불일치");
    expect(resSimilar.fileKey).toBe("partner-docs…");
  });

  it("빈 fileUrl 및 비정상 URL은 '복원 불가'로 분류된다", async () => {
    const { classifyDoc } = await import("./ops-partner-docs-migrate-dryrun.mjs");

    const emptyDoc = { id: "20", partnerId: "p1", fileUrl: "" };
    expect(classifyDoc(emptyDoc).status).toBe("복원 불가");

    const invalidDoc = { id: "21", partnerId: "p1", fileUrl: "https://pub.test/products/sample.png" };
    expect(classifyDoc(invalidDoc).status).toBe("복원 불가");
  });

  it("출력에 키 원문이 노출되지 않고(앞 12자+…), 마지막 줄 경고 문구가 포함된다", async () => {
    const { dryRunMigratePartnerDocs, formatDryRunOutput } = await import("./ops-partner-docs-migrate-dryrun.mjs");

    const fullSecretKey = "partner-docs/p1/sensitive_identification_card_12345.png";
    const docs = [
      { id: "30", partnerId: "p1", fileUrl: `https://pub.test/${fullSecretKey}` },
    ];

    const results = dryRunMigratePartnerDocs(docs);
    const output = formatDryRunOutput(results);

    expect(output.includes(fullSecretKey)).toBe(false);
    expect(output.includes("sensitive_identification")).toBe(false);
    expect(output.includes("partner-docs…")).toBe(true);
    expect(output.includes("R2 객체 존재는 미확인(10-11 partner-docs 삭제 도구가 있었음)")).toBe(true);
  });

  it("import만으로는 main이 실행되지 않고 콘솔 출력이나 쓰기 부수효과가 없다", async () => {
    const consoleSpy = vi.spyOn(console, "log");
    await import("./ops-partner-docs-migrate-dryrun.mjs");
    expect(consoleSpy).not.toHaveBeenCalled();
    consoleSpy.mockRestore();
  });
});
