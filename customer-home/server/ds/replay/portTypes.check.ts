// 타입 고정 파일(런타임 없음) — 하네스 tsc 가 본다. claim 의 targetId 를 선택형으로 되돌리면 아래 ts-expect-error 가 미사용이 되어 tsc 가 실패한다.
import type { InboxReplayPort } from "./types.js";

declare const port: InboxReplayPort;

// @ts-expect-error targetId 는 필수 인자다
void port.claim({ id: "x", owner: "w", leaseMs: 1 });
