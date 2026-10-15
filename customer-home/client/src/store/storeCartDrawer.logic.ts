import { formatFee } from "./storePrice";

export interface CartTotalDisplay {
  amount: string | null;
  unknownCount: number;
}

export function cartTotalDisplay(
  knownTotal: number,
  unknownCount: number
): CartTotalDisplay {
  const amount = formatFee(knownTotal);
  if (amount === null) {
    return { amount: null, unknownCount: 0 };
  }
  return { amount, unknownCount };
}
