export { PRIVACY_CONSENT_VERSION, privacyConsentSections, type PrivacyConsentSection } from "@shared/privacyConsent";

export function resolveConsentToggle(privacyAcknowledged: boolean, checked: boolean) {
  if (checked && !privacyAcknowledged) return { consent: false, shouldOpenPrivacy: true };
  return { consent: checked, shouldOpenPrivacy: false };
}
