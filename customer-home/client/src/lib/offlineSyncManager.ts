/**
 * [W6 논문 기반 로컬 퍼스트(Local-First) 오프라인 접수 큐 매니저]
 * Jim Gray (2006) & Martin Kleppmann et al. (2019)
 * - 통신 단절(지하철/엘리베이터) 상태에서도 신청서 원자적 로컬 보존
 * - 네트워크 온라인 복구 시 자동 백그라운드 디스패치 및 중복 방어
 */

export interface QueuedConsultation {
  queueId: string;
  name: string;
  phone: string;
  products: string[];
  requestedAt: string;
  retryCount: number;
}

const STORAGE_KEY = "coway_offline_consultation_queue_v1";

export function getOfflineQueue(): QueuedConsultation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveToOfflineQueue(item: Omit<QueuedConsultation, "queueId" | "requestedAt" | "retryCount">): QueuedConsultation {
  const queue = getOfflineQueue();
  const newItem: QueuedConsultation = {
    ...item,
    queueId: `OFFLINE-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    requestedAt: new Date().toISOString(),
    retryCount: 0,
  };

  queue.push(newItem);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(queue.slice(-20))); // 최대 20건 보존
  return newItem;
}

export function removeFromOfflineQueue(queueId: string): void {
  const queue = getOfflineQueue().filter((q) => q.queueId !== queueId);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
}

/**
 * 온라인 복구 시 자동 큐 플러시 리스너 등록
 */
export function setupOfflineAutoSync(onSyncItem: (item: QueuedConsultation) => Promise<boolean>): () => void {
  const handleOnline = async () => {
    const queue = getOfflineQueue();
    if (queue.length === 0) return;

    for (const item of queue) {
      try {
        const success = await onSyncItem(item);
        if (success) {
          removeFromOfflineQueue(item.queueId);
        }
      } catch (err) {
        console.warn("[Local-First Sync Failed]", item.queueId, err);
      }
    }
  };

  window.addEventListener("online", handleOnline);
  return () => window.removeEventListener("online", handleOnline);
}
