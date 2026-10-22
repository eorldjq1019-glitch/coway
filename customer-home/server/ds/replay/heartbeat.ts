export interface StartHeartbeatOptions {
  port: {
    heartbeat(opts: { id: string; owner: string; gen: number; leaseMs: number }): Promise<boolean>;
  };
  id: string;
  owner: string;
  gen: number;
  leaseMs: number;
  intervalMs: number;
  onAbort: () => void;
}

export interface HeartbeatHandle {
  stop(): void;
}

export function startHeartbeat(opts: StartHeartbeatOptions): HeartbeatHandle {
  const { port, id, owner, gen, leaseMs, intervalMs, onAbort } = opts;

  if (
    typeof leaseMs !== "number" ||
    !Number.isInteger(leaseMs) ||
    Number.isNaN(leaseMs) ||
    leaseMs <= 0 ||
    typeof intervalMs !== "number" ||
    !Number.isInteger(intervalMs) ||
    Number.isNaN(intervalMs) ||
    intervalMs <= 0 ||
    leaseMs <= intervalMs
  ) {
    throw new Error(
      `Invalid heartbeat timing: leaseMs (${leaseMs}) must be > intervalMs (${intervalMs}), and both must be positive integers`
    );
  }

  let active = true;
  const timer = setInterval(async () => {
    if (!active) return;
    try {
      const ok = await port.heartbeat({ id, owner, gen, leaseMs });
      if (!ok && active) {
        onAbort();
      }
    } catch {
      // 네트워크 일시 오류 등: 즉시 abort하지 않고 다음 주기 재시도 허용
    }
  }, intervalMs);

  return {
    stop() {
      active = false;
      clearInterval(timer);
    },
  };
}
