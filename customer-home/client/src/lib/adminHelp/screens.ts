import type { ScreenHelp } from "./types";
import { TODAY_HELP } from "./screens/today";
import { MARKETING_HELP } from "./screens/marketing";
import { SHOWROOM_HELP } from "./screens/showroom";
import { PARTNERS_HELP } from "./screens/partners";
import { OPERATIONS_HELP } from "./screens/operations";
import { DEV_HELP } from "./screens/dev";

/**
 * 화면별 도움말 원장.
 * 키는 ADMIN_BASE 를 뺀 뒷부분 ("/" 또는 "/products" 등 메뉴 경로 인자 그대로).
 */
export const SCREEN_HELP: Record<string, ScreenHelp> = {
  ...TODAY_HELP,
  ...MARKETING_HELP,
  ...SHOWROOM_HELP,
  ...PARTNERS_HELP,
  ...OPERATIONS_HELP,
  ...DEV_HELP,
};

export const HELP_COMPLETE = true;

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
