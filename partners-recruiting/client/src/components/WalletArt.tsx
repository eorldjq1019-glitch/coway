import React from "react";
import { motion, useTransform, type MotionValue } from "framer-motion";

export const WALLET_SLOT_TOP = 28;
export const WALLET_CARD_VISIBLE_START = 100;
export const WALLET_CARD_VISIBLE_END = 22;

export function calcCardTopPercent(visibleRatio: number): number {
  return 100 - (48 * visibleRatio) / 73;
}

export interface WalletArtProps {
  slotCardY?: MotionValue<number> | number;
  slotCardOpacity?: MotionValue<number> | number;
  cardImageUrl?: string;
  prefersReducedMotion?: boolean;
  className?: string;
  children?: React.ReactNode;
}

export function WalletArt({
  slotCardY = WALLET_CARD_VISIBLE_END,
  slotCardOpacity = 1,
  cardImageUrl: _cardImageUrl,
  prefersReducedMotion = false,
  className = "",
  children,
}: WalletArtProps) {
  const finalCardY = prefersReducedMotion ? WALLET_CARD_VISIBLE_END : slotCardY;
  const finalCardOpacity = prefersReducedMotion ? 1 : slotCardOpacity;

  const cardTop =
    typeof finalCardY === "number"
      ? `${calcCardTopPercent(finalCardY)}%`
      : useTransform(finalCardY, (y) => `${calcCardTopPercent(Number(y))}%`);

  const cardOpacity =
    typeof finalCardOpacity === "number"
      ? finalCardOpacity
      : useTransform(finalCardOpacity, (v) => Number(v));

  return (
    <div
      className={`relative w-full aspect-[1156/973] select-none overflow-visible ${className}`}
      aria-hidden="true"
    >
      {/* Wallet Front Image (zIndex: 1) */}
      <img
        src="/brand/wallet-front.webp"
        srcSet="/brand/wallet-front-1x.webp 640w, /brand/wallet-front.webp 1280w"
        sizes="(max-width: 640px) 92vw, 640px"
        alt="코웨이 파트너스 지갑"
        className="absolute inset-0 w-full h-full object-contain pointer-events-none"
        style={{ zIndex: 1 }}
      />

      {/* Card entering the slot (clipped between top -45% and slot line 28%, zIndex: 10) */}
      <div
        data-testid="wallet-slot-card"
        className="absolute overflow-hidden pointer-events-none"
        style={{
          left: "19%",
          width: "62%",
          top: "-45%",
          height: "73%",
          zIndex: 10,
        }}
      >
        <motion.div
          style={{
            position: "absolute",
            left: 0,
            width: "100%",
            top: cardTop,
            opacity: cardOpacity,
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

        {/* Slot Shadow above slot line (height 6%, zIndex: 11) */}
        <div
          data-testid="wallet-slot-shadow"
          className="absolute inset-x-0 bottom-0 pointer-events-none"
          style={{
            height: "6%",
            background: "linear-gradient(transparent, rgba(0, 0, 0, 0.35))",
            zIndex: 11,
          }}
        />
      </div>

      {/* Amount Overlay Container (zIndex: 20) */}
      <div
        data-testid="wallet-amount-overlay"
        className="absolute inset-0 pointer-events-none"
        style={{ zIndex: 20 }}
      >
        {children}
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
