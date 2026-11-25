import { describe, it, expect, vi } from "vitest";
import { isDevtoolsShortcut, installDevtoolsKeyBlock } from "./blockDevtoolsKeys";

const base = { key: "", code: "", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };
const k = (o: Partial<typeof base>) => ({ ...base, ...o });

describe("DEVKEY1 개발자 도구 단축키 판별", () => {
  it.each([
    ["F12", k({ key: "F12", code: "F12" })],
    ["Ctrl+Shift+I", k({ key: "I", code: "KeyI", ctrlKey: true, shiftKey: true })],
    ["Ctrl+Shift+J", k({ key: "J", code: "KeyJ", ctrlKey: true, shiftKey: true })],
    ["Ctrl+Shift+C", k({ key: "C", code: "KeyC", ctrlKey: true, shiftKey: true })],
    ["Ctrl+U", k({ key: "u", code: "KeyU", ctrlKey: true })],
    ["Cmd+Opt+I", k({ key: "ˆ", code: "KeyI", metaKey: true, altKey: true })],
    ["Cmd+Shift+C", k({ key: "c", code: "KeyC", metaKey: true, shiftKey: true })],
    ["Cmd+Opt+U", k({ key: "¨", code: "KeyU", metaKey: true, altKey: true })],
  ])("%s 는 막는다", (_name, e) => {
    expect(isDevtoolsShortcut(e)).toBe(true);
  });

  it.each([
    ["Ctrl+C 복사", k({ key: "c", code: "KeyC", ctrlKey: true })],
    ["Ctrl+V 붙여넣기", k({ key: "v", code: "KeyV", ctrlKey: true })],
    ["Ctrl+Alt+C AltGr 글자", k({ key: "ć", code: "KeyC", ctrlKey: true, altKey: true })],
    ["Ctrl+Alt+U", k({ key: "u", code: "KeyU", ctrlKey: true, altKey: true })],
    ["Cmd+U", k({ key: "u", code: "KeyU", metaKey: true })],
    ["글자 i", k({ key: "i", code: "KeyI" })],
    ["F5 새로고침", k({ key: "F5", code: "F5" })],
    ["Ctrl+Alt+Shift+C AltGr 대문자", k({ key: "Ć", code: "KeyC", ctrlKey: true, altKey: true, shiftKey: true })],
  ])("%s 는 막지 않는다", (_name, e) => {
    expect(isDevtoolsShortcut(e)).toBe(false);
  });

  it("installDevtoolsKeyBlock: keydown 을 캡처 단계로 걸고 단축키만 preventDefault", () => {
    const addEventListener = vi.fn();
    installDevtoolsKeyBlock({ addEventListener } as unknown as Document);
    expect(addEventListener).toHaveBeenCalledTimes(1);
    const [type, handler, capture] = addEventListener.mock.calls[0];
    expect(type).toBe("keydown");
    expect(capture).toBe(true);
    const blocked = { ...k({ key: "F12", code: "F12" }), preventDefault: vi.fn() };
    handler(blocked);
    expect(blocked.preventDefault).toHaveBeenCalledTimes(1);
    const allowed = { ...k({ key: "c", code: "KeyC", ctrlKey: true }), preventDefault: vi.fn() };
    handler(allowed);
    expect(allowed.preventDefault).not.toHaveBeenCalled();
  });
});
