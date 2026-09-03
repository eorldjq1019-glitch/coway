const STORAGE_KEY = "coway_resume_state";
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export interface ResumeState {
  housingId: string;
  housingLabel: string;
  sceneId: string;
  sceneLabel: string;
  cartProductIds: string[];
  productNames: string[];
  savedAt: number;
}

function getStorage(): Storage | null {
  if (typeof localStorage !== "undefined") return localStorage;
  if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
  return null;
}

export function saveResumeState(data: Omit<ResumeState, "savedAt">): void {
  const storage = getStorage();
  if (!storage) return;

  const payload: ResumeState = {
    ...data,
    savedAt: Date.now(),
  };

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

export function loadResumeState(): ResumeState | null {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const data = JSON.parse(raw);
    if (!data || typeof data !== "object") return null;

    // 1. 유효기간 만료 검사 (30일 초과 시 자동 폐기)
    if (!data.savedAt || Date.now() - data.savedAt > THIRTY_DAYS_MS) {
      storage.removeItem(STORAGE_KEY);
      return null;
    }

    // 2. 필수 필드 유효성 검사
    if (!data.housingId || !data.sceneId || !Array.isArray(data.cartProductIds)) {
      return null;
    }

    return data as ResumeState;
  } catch {
    // 손상된 JSON 무시 및 안전 복구
    return null;
  }
}

export function clearResumeState(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {}
}
