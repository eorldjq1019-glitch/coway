import { describe, it, expect, vi, beforeEach } from "vitest";
import { HOME_BENEFITS_KEY, SITE_VERIFICATION_KEY } from "../shared/homeBenefits.js";
import { systemConfigsRouter } from "./routers/systemConfigs.js";
import * as dbMod from "./db.js";

describe("HB1C — 공개 설정 두 키 strict 검사 및 파싱 결과만 저장", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const caller = systemConfigsRouter.createCaller({
    user: { role: "super_admin", openId: "dev-1", email: "dev@coway.kr" } as any,
  } as any);

  it("home_benefits 에 apiKey 필드 추가 → BAD_REQUEST 및 setSystemConfig 호출 0건", async () => {
    const setConfigSpy = vi.spyOn(dbMod, "setSystemConfig").mockResolvedValue(undefined as any);
    await expect(
      caller.save({
        key: HOME_BENEFITS_KEY,
        valueJson: {
          items: [
            { title: "혜택 1", desc: "설명 1", enabled: true },
            { title: "혜택 2", desc: "설명 2", enabled: false },
            { title: "혜택 3", desc: "설명 3", enabled: true },
          ],
          apiKey: "secret-leak-attempt",
        },
        isSecret: 0,
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    expect(setConfigSpy).not.toHaveBeenCalled();
  });

  it("items[0] 에 extra 필드 → BAD_REQUEST 및 setSystemConfig 호출 0건", async () => {
    const setConfigSpy = vi.spyOn(dbMod, "setSystemConfig").mockResolvedValue(undefined as any);
    await expect(
      caller.save({
        key: HOME_BENEFITS_KEY,
        valueJson: {
          items: [
            { title: "혜택 1", desc: "설명 1", enabled: true, extra: "unallowed" },
            { title: "혜택 2", desc: "설명 2", enabled: false },
            { title: "혜택 3", desc: "설명 3", enabled: true },
          ],
        },
        isSecret: 0,
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    expect(setConfigSpy).not.toHaveBeenCalled();
  });

  it("site_verification 에 token 필드 → BAD_REQUEST 및 setSystemConfig 호출 0건", async () => {
    const setConfigSpy = vi.spyOn(dbMod, "setSystemConfig").mockResolvedValue(undefined as any);
    await expect(
      caller.save({
        key: SITE_VERIFICATION_KEY,
        valueJson: {
          google: "google1234abcd.html",
          token: "secret-token",
        },
        isSecret: 0,
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    expect(setConfigSpy).not.toHaveBeenCalled();
  });

  it("정상 값 저장 시 setSystemConfig 에 넘어간 valueJson 이 정확히 파싱 결과", async () => {
    const setConfigSpy = vi.spyOn(dbMod, "setSystemConfig").mockResolvedValue(undefined as any);
    vi.spyOn(dbMod, "createAuditLog").mockResolvedValue(undefined as any);

    const normalHomeBenefits = {
      items: [
        { title: "혜택 1", desc: "설명 1", enabled: true },
        { title: "혜택 2", desc: "설명 2", enabled: false },
        { title: "혜택 3", desc: "설명 3", enabled: true },
      ],
    };

    await caller.save({
      key: HOME_BENEFITS_KEY,
      valueJson: normalHomeBenefits,
      isSecret: 0,
    });

    expect(setConfigSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        key: HOME_BENEFITS_KEY,
        valueJson: normalHomeBenefits,
        isSecret: 0,
      })
    );

    const normalSiteVerification = {
      google: "google1234abcd.html",
    };

    await caller.save({
      key: SITE_VERIFICATION_KEY,
      valueJson: normalSiteVerification,
      isSecret: 0,
    });

    expect(setConfigSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        key: SITE_VERIFICATION_KEY,
        valueJson: normalSiteVerification,
        isSecret: 0,
      })
    );
  });

  it("두 키에 isSecret:1 → BAD_REQUEST 및 저장 0건", async () => {
    const setConfigSpy = vi.spyOn(dbMod, "setSystemConfig").mockResolvedValue(undefined as any);

    await expect(
      caller.save({
        key: HOME_BENEFITS_KEY,
        valueJson: {
          items: [
            { title: "혜택 1", desc: "설명 1", enabled: true },
            { title: "혜택 2", desc: "설명 2", enabled: false },
            { title: "혜택 3", desc: "설명 3", enabled: true },
          ],
        },
        isSecret: 1,
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST", message: "공개 설정은 비밀로 저장할 수 없습니다" });

    await expect(
      caller.save({
        key: SITE_VERIFICATION_KEY,
        valueJson: {
          google: "google1234abcd.html",
        },
        isSecret: 1,
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST", message: "공개 설정은 비밀로 저장할 수 없습니다" });

    expect(setConfigSpy).not.toHaveBeenCalled();
  });

  it("다른 키(contact) 는 기존처럼 저장된다", async () => {
    const setConfigSpy = vi.spyOn(dbMod, "setSystemConfig").mockResolvedValue(undefined as any);
    vi.spyOn(dbMod, "createAuditLog").mockResolvedValue(undefined as any);

    const contactVal = { phone: "1588-5200", extraField: "permitted" };
    await caller.save({
      key: "contact",
      valueJson: contactVal,
      isSecret: 0,
    });

    expect(setConfigSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        key: "contact",
        valueJson: contactVal,
        isSecret: 0,
      })
    );
  });

  it("대표 계정으로 SITE_VERIFICATION_KEY 수정 시 FORBIDDEN 및 setSystemConfig 호출 0건", async () => {
    const setConfigSpy = vi.spyOn(dbMod, "setSystemConfig").mockResolvedValue(undefined as any);
    const presCaller = systemConfigsRouter.createCaller({
      user: { role: "president", openId: "pres-1", email: "pres@coway.kr" } as any,
    } as any);

    await expect(
      presCaller.save({
        key: SITE_VERIFICATION_KEY,
        valueJson: { google: "google1234abcd.html" },
        isSecret: 0,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    expect(setConfigSpy).not.toHaveBeenCalled();
  });
});
