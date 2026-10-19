let userMemoMap = new WeakMap<object, Promise<unknown>>();

/**
 * HTTP 요청 객체(req)를 키로 사용하여 같은 요청/배치 내에서 사용자 조회 Promise를 재사용합니다.
 * - 동일 req: 첫 조회 Promise를 공유 (동시 또는 순차 호출 시 단 1회만 조회)
 * - loader 실패(throw/reject): 캐시에서 즉시 제거하여 다음 호출이 재시도할 수 있도록 함
 * - req가 객체가 아니거나 없는 경우: loader를 직접 호출
 */
export async function memoUserForRequest<T>(
  req: unknown,
  loader: () => Promise<T>
): Promise<T> {
  if (!req || typeof req !== "object") {
    return loader();
  }

  const reqObj = req as object;
  const existing = userMemoMap.get(reqObj) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }

  const promise = Promise.resolve().then(() => loader());

  promise.catch(() => {
    if (userMemoMap.get(reqObj) === (promise as Promise<unknown>)) {
      userMemoMap.delete(reqObj);
    }
  });

  userMemoMap.set(reqObj, promise as Promise<unknown>);
  return promise;
}

export function _resetUserMemoMapForTests(): void {
  userMemoMap = new WeakMap<object, Promise<unknown>>();
}
