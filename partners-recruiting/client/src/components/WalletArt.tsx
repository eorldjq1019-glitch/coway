import React from "react";
import { motion, useTransform, type MotionValue } from "framer-motion";

export const WALLET_SLOT_TOP = 28;
export const WALLET_CARD_HEIGHT = 24;

export interface WalletArtProps {
  slotCardY?: MotionValue<number> | number;
  slotCardOpacity?: MotionValue<number> | number;
  cardImageUrl?: string;
  prefersReducedMotion?: boolean;
  className?: string;
}

export function WalletArt({
  slotCardY = WALLET_SLOT_TOP - 8,
  slotCardOpacity = 1,
  cardImageUrl,
  prefersReducedMotion = false,
  className = "",
}: WalletArtProps) {
  const finalCardY = prefersReducedMotion ? (WALLET_SLOT_TOP - 8) : slotCardY;
  const finalCardOpacity = prefersReducedMotion ? 1 : slotCardOpacity;

  const cardTop =
    typeof finalCardY === "number"
      ? `${(finalCardY / WALLET_SLOT_TOP) * 100}%`
      : useTransform(finalCardY, (y) => `${(Number(y) / WALLET_SLOT_TOP) * 100}%`);

  return (
    <div
      className={`relative w-full aspect-[1156/973] select-none ${className}`}
      aria-hidden="true"
    >
      {/* Wallet Front Image */}
      <img
        src="/brand/wallet-front.webp"
        srcSet="/brand/wallet-front-1x.webp 640w, /brand/wallet-front.webp 1280w"
        sizes="(max-width: 640px) 92vw, 640px"
        alt="코웨이 파트너스 지갑"
        className="absolute inset-0 w-full h-full object-contain pointer-events-none"
      />

      {/* Card entering the slot (clipped below slot line y=28%) */}
      <div
        data-testid="wallet-slot-card"
        className="absolute overflow-hidden pointer-events-none"
        style={{
          left: "19%",
          width: "62%",
          top: 0,
          height: `${WALLET_SLOT_TOP}%`,
          zIndex: 10,
        }}
      >
        <motion.div
          style={{
            position: "absolute",
            left: 0,
            width: "100%",
            top: cardTop,
            opacity: finalCardOpacity,
          }}
        >
          <img
            src="/brand/wallet-slot-card.webp"
            srcSet="/brand/wallet-slot-card-1x.webp 640w, /brand/wallet-slot-card.webp 1280w"
            sizes="(max-width: 640px) 60vw, 400px"
            alt="코웨이 멤버십 카드"
            className="w-full h-auto block select-none rounded-[6px] shadow-xs"
          />
        </motion.div>
      </div>

      {/* Horizontal Slot Marker */}
      <div
        data-testid="wallet-slot"
        className="absolute pointer-events-none opacity-0"
        style={{
          left: "19%",
          width: "62%",
          top: `${WALLET_SLOT_TOP}%`,
          height: "2px",
        }}
      />
    </div>
  );
}

export default WalletArt;
