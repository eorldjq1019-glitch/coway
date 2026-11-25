// DEVKEY1: 개발자 도구·소스 보기 단축키를 막는다(F12, Ctrl+Shift+I/J/C, Ctrl+U, 맥 Cmd+Opt+I/J/C·Cmd+Shift+C·Cmd+Opt+U).
// 브라우저 메뉴로 여는 것은 페이지가 막을 수 없다 — 일반 방문자용 억제이고 보안 장치가 아니다.
type KeyLike = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey">;

const PANEL_CODES = new Set(["KeyI", "KeyJ", "KeyC"]);

export function isDevtoolsShortcut(e: KeyLike): boolean {
  if (e.key === "F12") return true;
  if (e.ctrlKey && e.shiftKey && !e.altKey && PANEL_CODES.has(e.code)) return true;
  if (e.metaKey && (e.altKey || e.shiftKey) && PANEL_CODES.has(e.code)) return true;
  if (e.ctrlKey && !e.altKey && !e.shiftKey && e.code === "KeyU") return true;
  if (e.metaKey && e.altKey && e.code === "KeyU") return true;
  return false;
}

export function installDevtoolsKeyBlock(target: Pick<Document, "addEventListener">): void {
  target.addEventListener(
    "keydown",
    (event) => {
      if (isDevtoolsShortcut(event)) event.preventDefault();
    },
    true,
  );
}
