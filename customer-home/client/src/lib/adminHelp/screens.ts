import type { ScreenHelp } from "./types";

export const SCREEN_HELP: Record<string, ScreenHelp> = {};

export const HELP_COMPLETE = false;

export const HELP_UI = {
  buttonLabel: "이 화면 도움말",
  tasksTitle: "이 화면에서 할 수 있는 일",
  cautionsTitle: "주의",
  close: "닫기",
  firstVisit: "처음이면 ?를 눌러 사용법을 보세요",
  actionResult: "누르면",
  actionIrreversible: "되돌릴 수 없습니다",
  actionReversible: "나중에 되돌릴 수 있습니다",
  whoCanUse: "사용 가능",
  disabled: "지금 누를 수 없는 이유",
} as const;
