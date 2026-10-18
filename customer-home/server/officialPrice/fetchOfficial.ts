// customer-home/server/officialPrice/fetchOfficial.ts

export type OfficialVipItem = {
  contractid: string;
  usedutymonth: string;
  orgmonthamt: string | number;
  monthamt: string | number;
  modelno: string;
  usetp?: string;
  goodsnm?: string;
  [key: string]: any;
};

export type OfficialFetchSuccess = {
  ok: true;
  data: any;
  vipList: OfficialVipItem[];
  compProductList: any[];
};

export type OfficialFetchError = {
  ok: false;
  error: string;
};

export type OfficialFetchResult = OfficialFetchSuccess | OfficialFetchError;

export interface FetchOfficialOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

export async function fetchOfficialPackage(
  prdno: number | string,
  opts: FetchOfficialOptions = {}
): Promise<OfficialFetchResult> {
  const timeoutMs = opts.timeoutMs ?? 4000;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);

  let combinedSignal: AbortSignal;
  if (opts.signal) {
    if (typeof AbortSignal.any === "function") {
      combinedSignal = AbortSignal.any([opts.signal, timeoutSignal]);
    } else {
      const controller = new AbortController();
      const onAbort = () => controller.abort();
      opts.signal.addEventListener("abort", onAbort, { once: true });
      timeoutSignal.addEventListener("abort", onAbort, { once: true });
      combinedSignal = controller.signal;
    }
  } else {
    combinedSignal = timeoutSignal;
  }

  const url = `https://www.coway.com/core/fproduct/package/detail/${prdno}?reRentalFlag=N`;

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": "CowayStore/1.0 (customer-home official price sync)",
        Accept: "application/json",
      },
      signal: combinedSignal,
    });

    if (!res.ok) {
      return { ok: false, error: `HTTP_${res.status}` };
    }

    const json = (await res.json()) as any;
    if (json?.code !== 200 || !json?.obj) {
      return {
        ok: false,
        error: json?.message || `API_CODE_${json?.code ?? "EMPTY"}`,
      };
    }

    const compProductList = json.obj.compProductList;
    if (!Array.isArray(compProductList) || compProductList.length === 0) {
      return { ok: false, error: "NO_PRODUCT_LIST" };
    }

    const vipList = compProductList[0]?.vipList;
    if (!Array.isArray(vipList)) {
      return { ok: false, error: "NO_VIP_LIST" };
    }

    return {
      ok: true,
      data: json.obj,
      vipList,
      compProductList,
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || "FETCH_FAILED",
    };
  }
}
