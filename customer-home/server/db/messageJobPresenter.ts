import { decryptLeadField } from "./leadCrypto.js";
import { maskPhoneNumber } from "../../shared/pii.js";

// 문자 작업은 수신 번호·본문(이름 포함)을 암호화해 저장한다(PH17a). 내보낼 때: 번호는 마스킹, 본문은 복호화.
// 기존 평문 문서는 decryptLeadField 가 그대로 통과시킨다.
export function presentMessageJob<T extends { recipient?: string | null; body?: string | null }>(job: T): T {
  return {
    ...job,
    recipient: job.recipient == null ? job.recipient : maskPhoneNumber(decryptLeadField(job.recipient, false)),
    body: job.body == null ? job.body : decryptLeadField(job.body, false),
  } as T;
}
