/**
 * R2 민감 객체 관리 CLI 인자 파서 및 삭제 정책
 */

export const SENSITIVE_PREFIXES = [
  "partner-docs/",
  "hq-reports/",
  "auditLogs/",
];

export const DELETABLE_PREFIXES = [
  "partner-docs/",
  "hq-reports/",
];

/**
 * 접두사 삭제 허용 여부 판정 (auditLogs/ 는 5년 법정 보관으로 절대 삭제 금지)
 */
export function isDeletablePrefix(prefix) {
  return DELETABLE_PREFIXES.includes(prefix);
}

/**
 * 민감 객체 키 축약 함수: 접두사/…/<마지막 8자>
 */
export function shortenSensitiveKey(key, prefix) {
  if (!key) return "";
  const last8 = key.length <= 8 ? key : key.slice(-8);
  if (prefix) {
    const cleanPrefix = prefix.replace(/\/+$/, "");
    return `${cleanPrefix}/…/${last8}`;
  }
  const slashIdx = key.indexOf("/");
  const p = slashIdx >= 0 ? key.slice(0, slashIdx) : "";
  return p ? `${p}/…/${last8}` : `…/${last8}`;
}

export const truncateSensitiveKey = shortenSensitiveKey;

/**
 * 삭제 실패 에러 항목 포맷: 키 축약 적용 (전체 키 노출 방지)
 */
export function formatDeleteFailure(key, prefix, error) {
  return {
    key: shortenSensitiveKey(key, prefix),
    error: typeof error === "string" ? error : error?.message || String(error),
  };
}

export const formatDeleteError = formatDeleteFailure;

/**
 * CLI 인자 파싱 및 안전 검증
 */
export function parseArgs(argv = [], envBucket = "") {
  let help = false;
  let isDelete = false;
  let showKeys = false;
  let confirmBucket = "";
  let bucket = envBucket || "";

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--delete") {
      isDelete = true;
    } else if (arg === "--show-keys") {
      showKeys = true;
    } else if (arg === "--confirm-bucket") {
      confirmBucket = argv[++i] || "";
    } else if (arg === "--bucket") {
      bucket = argv[++i] || "";
    }
  }

  if (help) {
    return {
      help: true,
      isDelete: false,
      showKeys: false,
      canDelete: false,
      bucket,
      confirmBucket,
      deleteError: null,
    };
  }

  let canDelete = false;
  let deleteError = null;

  if (isDelete) {
    if (!confirmBucket) {
      deleteError = "--confirm-bucket <버킷이름> 인자가 누락되었습니다.";
    } else if (!bucket || confirmBucket !== bucket) {
      deleteError = `확인 버킷 이름('${confirmBucket}')이 대상 버킷('${bucket}')과 일치하지 않습니다.`;
    } else {
      canDelete = true;
    }
  }

  return {
    help: false,
    isDelete,
    showKeys,
    canDelete,
    bucket,
    confirmBucket,
    deleteError,
  };
}
