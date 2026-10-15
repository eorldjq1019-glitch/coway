import { describe, it, expect } from "vitest";
import { rekeyId } from "./rekey-admin-contrast-baseline.mjs";

describe("rekey-admin-contrast-baseline 단위 테스트", () => {
  it("light 배경 교체 (#f6f7f5 -> #f6f6f6)", () => {
    const original = "client/src/pages/AdminButtons.css::.foo::light::#dc2626-on-#f6f7f5";
    const expected = "client/src/pages/AdminButtons.css::.foo::light::#dc2626-on-#f6f6f6";
    expect(rekeyId(original)).toBe(expected);
  });

  it("dark 글자·배경 교체 (#eceeed -> #f0f0f0, #0b0d0c -> #0b0b0b)", () => {
    const original = "client/src/pages/AdminDev.css::.bar::dark::#eceeed-on-#0b0d0c";
    const expected = "client/src/pages/AdminDev.css::.bar::dark::#f0f0f0-on-#0b0b0b";
    expect(rekeyId(original)).toBe(expected);
  });

  it("green 삭제 (null 반환)", () => {
    const original = "client/src/pages/AdminDev.css::.emergency-toggle-btn.is-kill::green::#ffffff-on-#059669";
    expect(rekeyId(original)).toBeNull();
  });

  it("셀렉터 안의 hex 같은 문자열(.x-10b981)은 안 바뀜", () => {
    const original = "client/src/pages/AdminButtons.css::.x-10b981::light::#10b981-on-#f6f7f5";
    const expected = "client/src/pages/AdminButtons.css::.x-10b981::light::#111111-on-#f6f6f6";
    expect(rekeyId(original)).toBe(expected);
  });

  it("표에 없는 hex(#dc2626) 그대로", () => {
    const original = "client/src/pages/AdminDev.css::.locked::light::#dc2626-on-#ffffff";
    const expected = "client/src/pages/AdminDev.css::.locked::light::#dc2626-on-#ffffff";
    expect(rekeyId(original)).toBe(expected);
  });

  it("두 번 적용해도 같음 (idempotence)", () => {
    const lightId = "client/src/pages/AdminButtons.css::.btn::light::#10b981-on-#f6f7f5";
    const lightOnce = rekeyId(lightId);
    expect(rekeyId(lightOnce)).toBe(lightOnce);

    const darkId = "client/src/pages/Admin.css::.dark-btn::dark::#6ee7b7-on-#171a19";
    const darkOnce = rekeyId(darkId);
    expect(rekeyId(darkOnce)).toBe(darkOnce);
  });
});
