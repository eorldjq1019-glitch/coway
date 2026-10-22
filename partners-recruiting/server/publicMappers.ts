export type PublicSubmitResult =
  | {
      isExisting: false;
      id: string;
      createdAt: Date | string;
      completionToken: string;
      customerToken: string;
    }
  | {
      isExisting: true;
      createdAt: Date | string;
    };

export function toPublicSubmitResult(created: {
  id: string;
  createdAt?: Date | string;
  completionToken?: string;
  customerToken?: string;
  isExisting?: boolean;
  [key: string]: unknown;
}): PublicSubmitResult {
  if (created.isExisting) {
    return {
      isExisting: true,
      createdAt: created.createdAt ?? new Date(),
    };
  }
  return {
    isExisting: false,
    id: created.id,
    createdAt: created.createdAt ?? new Date(),
    completionToken: created.completionToken ?? "",
    customerToken: created.customerToken ?? "",
  };
}
