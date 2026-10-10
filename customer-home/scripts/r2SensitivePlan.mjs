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
 * CLI 인자 파싱 및 안전 검증
 */
export function parseArgs(argv = [], envBucket = "") {
  let help = false;
  let isDelete = false;
  let confirmBucket = "";
  let bucket = envBucket || "";

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--delete") {
      isDelete = true;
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
    canDelete,
    bucket,
    confirmBucket,
    deleteError,
  };
}
