import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("FX-PR1 quality static checks", () => {
  const clientSrcDir = path.resolve(__dirname);

  it("quality.css에 고정 색상 리터럴(#797979, #e8f1ff, #fafbfc, #fff, #ffffff)이 없어야 한다", () => {
    const qualityCssPath = path.join(clientSrcDir, "quality.css");
    const content = fs.readFileSync(qualityCssPath, "utf-8");

    expect(content).not.toMatch(/#797979/i);
    expect(content).not.toMatch(/#e8f1ff/i);
    expect(content).not.toMatch(/#fafbfc/i);
    expect(content).not.toMatch(/#ffffff\b/i);
    expect(content).not.toMatch(/#fff\b/i);
  });

  it("한국어 화면 소스 파일에 교체 대상 영어 문구가 없어야 한다", () => {
    const checkList = [
      {
        file: "pages/Strength.tsx",
        forbidden: ["FIND YOUR WAY", "COWAY SECOND JOB"],
      },
      {
        file: "pages/Apply.tsx",
        forbidden: ["SECOND JOB CONSULTATION"],
      },
      {
        file: "pages/ApplyComplete.tsx",
        forbidden: ["CONSULTATION RECEIVED"],
      },
      {
        file: "pages/CampaignLanding.tsx",
        forbidden: ["SECOND JOB INVITATION"],
      },
      {
        file: "components/PrivacyConsentDialog.tsx",
        forbidden: ["PRIVACY CONSENT"],
      },
      {
        file: "pages/CustomerPortal.tsx",
        forbidden: ["COWAY SECOND JOB"],
      },
      {
        file: "pages/LeadSurvey.tsx",
        forbidden: ["COWAY SECOND JOB"],
      },
      {
        file: "pages/LegalPage.tsx",
        forbidden: ["COWAY SECOND JOB 공식 고지 문서"],
      },
    ];

    for (const item of checkList) {
      const filePath = path.join(clientSrcDir, item.file);
      const content = fs.readFileSync(filePath, "utf-8");
      for (const phrase of item.forbidden) {
        expect(content).not.toContain(phrase);
      }
    }
  });

  it("PartnerTools.tsx에서 ko 블록에는 PARTNER STARTER KIT이 없고 en 블록 1곳만 허용되어야 한다", () => {
    const filePath = path.join(clientSrcDir, "pages/PartnerTools.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    const matches = content.match(/PARTNER STARTER KIT/g);
    expect(matches).not.toBeNull();
    expect(matches?.length).toBe(1);

    const koBlock = content.match(/ko:\s*\{([\s\S]*?)\n\s*\},/)?.[1] ?? "";
    expect(koBlock).not.toContain("PARTNER STARTER KIT");

    const enBlock = content.match(/en:\s*\{([\s\S]*?)\n\s*\},/)?.[1] ?? "";
    expect(enBlock).toContain("PARTNER STARTER KIT");
  });

  it("ConsentAccordion.tsx에 invisible 클래스가 포함되어 있어야 한다", () => {
    const filePath = path.join(clientSrcDir, "components/ConsentAccordion.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    expect(content).toContain("invisible");
    expect(content).toContain("aria-hidden={!listOpen}");
  });
});
