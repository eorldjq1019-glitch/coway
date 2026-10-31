import { describe, it, expect, vi } from "vitest";
import {
  replacePhrases,
  findIsolatedWords,
  processFieldsRecursively,
  runLegalDocReplace,
} from "./legal-doc-replace.ts";

describe("legal-doc-replace unit tests", () => {
  it("replaces all 4 variations into 장팀장렌탈 and extracts context", () => {
    const raw = "여기는 코웨이 더좋은 공식대리점 본점이며 코웨이더좋은 공식대리점 및 코웨이 더좋은 공식 대리점 그리고 더좋은 공식대리점 안내.";
    const { newText, totalReplaced, contexts } = replacePhrases(raw);
    expect(totalReplaced).toBe(4);
    expect(newText).toBe("여기는 장팀장렌탈 본점이며 장팀장렌탈 및 장팀장렌탈 그리고 장팀장렌탈 안내.");
    expect(contexts.length).toBe(4);
  });

  it("handles isolated '공식' and '대리점' without replacing them", () => {
    const raw = "당사는 본사 공식 인증을 받은 대리점 협력사입니다.";
    const { newText, totalReplaced } = replacePhrases(raw);
    expect(totalReplaced).toBe(0);
    expect(newText).toBe(raw);
    const isolated = findIsolatedWords(newText);
    expect(isolated.official).toBe(1);
    expect(isolated.agency).toBe(1);
  });

  it("processes nested objects and arrays recursively, preserving structure", () => {
    const sample = {
      title: "서비스 이용약관",
      sections: [
        { heading: "제1조", text: "본 약관은 더좋은 공식대리점 이용 기준을 정합니다." },
        { heading: "제2조", details: { note: "코웨이 더좋은 공식대리점 준수사항" } },
      ],
      emptyField: null,
      numberField: 42,
    };
    const diffs = [];
    const isolated = [];
    const { updatedObj, hasChanged } = processFieldsRecursively(sample, "", diffs, isolated);

    expect(hasChanged).toBe(true);
    expect(diffs).toHaveLength(2);
    expect(updatedObj.sections[0].text).toContain("장팀장렌탈");
    expect(updatedObj.sections[1].details.note).toContain("장팀장렌탈");
  });

  it("dry-run makes 0 writes to Firestore", async () => {
    const updateSpy = vi.fn();
    const mockDb = {
      collection: (col) => ({
        doc: (id) => ({
          get: async () => ({
            exists: true,
            data: () => ({
              contentMd: "저희 코웨이 더좋은 공식대리점 방침",
            }),
          }),
          update: updateSpy,
        }),
      }),
    };

    const results = await runLegalDocReplace({ apply: false }, mockDb);
    expect(results).toHaveLength(2);
    expect(results[0].applied).toBe(false);
    expect(results[0].diffs.length).toBe(1);
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it("apply writes updated content and sets _backup_20261031 only once", async () => {
    const docsStore = {
      privacy_policy: {
        contentMd: "코웨이 더좋은 공식대리점 개인정보 안내",
        version: 2,
      },
      terms_of_service: {
        contentMd: "더좋은 공식대리점 이용약관",
        version: 1,
      },
    };
    const updateSpy = vi.fn(async (docId, payload) => {
      docsStore[docId] = { ...docsStore[docId], ...payload };
    });

    const mockDb = {
      collection: (col) => ({
        doc: (id) => ({
          get: async () => ({
            exists: true,
            data: () => docsStore[id],
          }),
          update: async (payload) => updateSpy(id, payload),
        }),
      }),
    };

    const results1 = await runLegalDocReplace({ apply: true, project: "coway-2026" }, mockDb);
    expect(results1[0].applied).toBe(true);
    expect(results1[1].applied).toBe(true);
    expect(updateSpy).toHaveBeenCalledTimes(2);
    expect(docsStore.privacy_policy._backup_20261031).toBeDefined();
    expect(docsStore.privacy_policy._backup_20261031.contentMd).toBe("코웨이 더좋은 공식대리점 개인정보 안내");
    expect(docsStore.privacy_policy.contentMd).toContain("장팀장렌탈");

    // Second apply with existing backup should not overwrite _backup_20261031
    const backupSnapshot = docsStore.privacy_policy._backup_20261031;
    await runLegalDocReplace({ apply: true, project: "coway-2026" }, mockDb);
    expect(docsStore.privacy_policy._backup_20261031).toBe(backupSnapshot);
  });

  it("apply with project mismatch exits with error", async () => {
    const exitSpy = vi.spyOn(process, "exit").mockImplementation((code) => {
      throw new Error(`EXIT_${code}`);
    });

    await expect(
      runLegalDocReplace({ apply: true, project: "wrong-project" }, {})
    ).rejects.toThrow("EXIT_2");
    exitSpy.mockRestore();
  });
});
