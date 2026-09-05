export interface PartnerPortalSmsParams {
  partnerName: string;
  portalUrl: string;
}

export function prepareSmsTemplate(params: PartnerPortalSmsParams): string;
export function prepareSmsTemplate(partnerName: string, portalUrl: string): string;
export function prepareSmsTemplate(
  paramsOrName: PartnerPortalSmsParams | string,
  maybePortalUrl?: string
): string {
  const partnerName = typeof paramsOrName === "object" ? paramsOrName.partnerName : paramsOrName;
  const portalUrl = typeof paramsOrName === "object" ? paramsOrName.portalUrl : (maybePortalUrl ?? "");
  return `[코웨이 파트너스] ${partnerName || "파트너"}님, 파트너 등록이 승인되었습니다. 전용 파트너 포털에 접속하여 추천인 코드 및 실적을 확인하세요: ${portalUrl}`;
}
