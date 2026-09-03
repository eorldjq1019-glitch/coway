const STORAGE_KEY = "coway_product_compare";
const MAX_COMPARE_LIMIT = 3;

function getStorage(): Storage | null {
  if (typeof sessionStorage !== "undefined") return sessionStorage;
  if (typeof window !== "undefined" && window.sessionStorage) return window.sessionStorage;
  return null;
}

export function getCompareProducts(): any[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addCompareProduct(product: any): {
  success: boolean;
  reason?: "max_limit" | "category_mismatch" | "already_added" | "invalid_product";
} {
  if (!product || !product.id) {
    return { success: false, reason: "invalid_product" };
  }

  const current = getCompareProducts();

  // 1. 중복 방지
  if (current.some((p) => p.id === product.id)) {
    return { success: false, reason: "already_added" };
  }

  // 2. 최대 3개 상한
  if (current.length >= MAX_COMPARE_LIMIT) {
    return { success: false, reason: "max_limit" };
  }

  // 3. 동일 카테고리 검증
  if (current.length > 0 && current[0].category !== product.category) {
    return { success: false, reason: "category_mismatch" };
  }

  const next = [...current, product];
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }

  return { success: true };
}

export function removeCompareProduct(productId: string): any[] {
  const current = getCompareProducts();
  const next = current.filter((p) => p.id !== productId);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }
  return next;
}

export function clearCompareProducts(): void {
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {}
  }
}
