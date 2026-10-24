import { z } from "zod";

export const PARTNER_CONTRACT_STATUSES = [
  "none",
  "sent",
  "signed",
  "declined",
  "expired",
] as const;

export type PartnerContractStatus = (typeof PARTNER_CONTRACT_STATUSES)[number];

export const PARTNER_CONTRACT_STATUS_LABELS: Record<PartnerContractStatus, string> = {
  none: "계약 전",
  sent: "서명 대기",
  signed: "서명 완료",
  declined: "거절",
  expired: "만료",
};

export interface PartnerContractData {
  status: PartnerContractStatus;
  url: string | null;
  sentAt: string | null;
  signedAt: string | null;
  externalId: string | null;
  version: string | null;
  documentUrl: string | null;
  eventIds: string[];
  updatedAt: string;
  updatedBy: string;
}

export function isHttpsUrl(s: unknown): boolean {
  if (typeof s !== "string" || !s.trim()) return false;
  try {
    const parsed = new URL(s);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export const WebhookPayloadSchema = z.object({
  eventId: z.string().min(1).max(100),
  type: z.enum([
    "contract.sent",
    "contract.signed",
    "contract.declined",
    "contract.expired",
  ]),
  partnerId: z.string().min(1).max(200),
  externalId: z.string().max(200).optional(),
  occurredAt: z.string().datetime().or(z.string().refine((s) => !isNaN(Date.parse(s)), {
    message: "Invalid ISO date string",
  })),
  documentUrl: z
    .string()
    .refine((val) => isHttpsUrl(val), {
      message: "documentUrl must be a valid https URL",
    })
    .optional(),
  url: z
    .string()
    .refine((val) => isHttpsUrl(val), {
      message: "url must be a valid https URL",
    })
    .optional(),
  version: z.string().max(50).optional(),
});

export function typeToStatus(
  type: "contract.sent" | "contract.signed" | "contract.declined" | "contract.expired"
): PartnerContractStatus {
  switch (type) {
    case "contract.sent":
      return "sent";
    case "contract.signed":
      return "signed";
    case "contract.declined":
      return "declined";
    case "contract.expired":
      return "expired";
  }
}
