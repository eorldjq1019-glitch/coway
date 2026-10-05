/** 관리자 화면 주소의 시작 경로. 추측하기 쉬운 /admin 을 쓰지 않는다(2026-10-06). 바꿀 때는 이 값만 바꾼다. */
export const ADMIN_BASE = "/ops-f4zbc3ay";
/** "/customers" → "/ops-f4zbc3ay/customers" */
export const adminPath = (sub = "") => `${ADMIN_BASE}${sub}`;
