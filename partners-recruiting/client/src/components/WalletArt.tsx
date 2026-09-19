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
  className = "",
  children,
}: WalletArtProps) {
  return (
    <div
      className={`relative w-full aspect-[1156/973] select-none overflow-visible ${className}`}
      aria-hidden="true"
    >
      {/* Wallet Base Image (zIndex: 1) */}
      <img
        src="/brand/wallet-front.webp"
        srcSet="/brand/wallet-front-1x.webp 640w, /brand/wallet-front-720.webp 720w, /brand/wallet-front-960.webp 960w, /brand/wallet-front.webp 1280w"
        sizes="(max-width: 640px) 92vw, 640px"
        alt="코웨이 더좋은 공식대리점 지갑"
        className="absolute inset-0 w-full h-full object-contain pointer-events-none"
        style={{ zIndex: 1 }}
      />

      {/* Wallet Front Flap below slot line (zIndex: 30) */}
      <img
        src="/brand/wallet-front.webp"
        srcSet="/brand/wallet-front-1x.webp 640w, /brand/wallet-front-720.webp 720w, /brand/wallet-front-960.webp 960w, /brand/wallet-front.webp 1280w"
        sizes="(max-width: 640px) 92vw, 640px"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-contain pointer-events-none"
        style={{ zIndex: 30, clipPath: "inset(28% 0 0 0)" }}
      />

      {/* Slot Shadow at slot line (zIndex: 31) */}
      <div
        data-testid="wallet-slot-shadow"
        className="absolute pointer-events-none"
        style={{
          left: "19%",
          width: "62%",
          top: `${WALLET_SLOT_TOP}%`,
          height: "6%",
          background: "linear-gradient(to bottom, rgba(0, 0, 0, 0.4), transparent)",
          zIndex: 31,
        }}
      />

      {/* Amount Overlay Container (zIndex: 40) */}
      <div
        data-testid="wallet-amount-overlay"
        className="absolute inset-0 pointer-events-none z-40"
        style={{ zIndex: 40 }}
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

