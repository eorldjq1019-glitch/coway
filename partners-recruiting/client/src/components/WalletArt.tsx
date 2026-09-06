import React from "react";
import { motion, type MotionValue } from "framer-motion";

export const WALLET_SLOT_TOP = 280;
export const WALLET_CARD_HEIGHT = 45;

export interface WalletArtProps {
  slotCardY?: MotionValue<number> | number;
  slotCardOpacity?: MotionValue<number> | number;
  cardImageUrl?: string;
  prefersReducedMotion?: boolean;
  className?: string;
}

export function WalletArt({
  slotCardY = WALLET_SLOT_TOP,
  slotCardOpacity = 1,
  cardImageUrl,
  prefersReducedMotion = false,
  className = "",
}: WalletArtProps) {
  const finalCardY = prefersReducedMotion ? WALLET_SLOT_TOP : slotCardY;
  const finalCardOpacity = prefersReducedMotion ? 1 : slotCardOpacity;

  return (
    <svg
      viewBox="0 0 640 420"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`w-full h-auto select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wallet-body-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f5913a" />
          <stop offset="100%" stopColor="#d9691c" />
        </linearGradient>

        <linearGradient id="wallet-flap-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffa756" />
          <stop offset="100%" stopColor="#e27627" />
        </linearGradient>

        <linearGradient id="wallet-slot-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8d3f0c" />
          <stop offset="100%" stopColor="#5a2606" />
        </linearGradient>

        <linearGradient id="wallet-snap-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e7e2d8" />
          <stop offset="100%" stopColor="#b9b2a5" />
        </linearGradient>

        <filter id="leather-grain" x="0%" y="0%" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="noise" />
          <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.10 0" result="grain" />
          <feBlend in="SourceGraphic" in2="grain" mode="multiply" />
        </filter>

        <filter id="slot-inner-shadow" x="-10%" y="-10%" width="120%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000000" floodOpacity="0.45" />
        </filter>

        <filter id="card-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#000000" floodOpacity="0.18" />
        </filter>

        <clipPath id="slot-card-clip">
          <rect x="180" y="260" width="280" height="25" />
        </clipPath>
      </defs>

      {/* Wallet Body */}
      <rect
        x="20"
        y="20"
        width="600"
        height="380"
        rx="36"
        fill="url(#wallet-body-grad)"
        filter="url(#leather-grain)"
      />

      {/* Perimeter Stitching */}
      <rect
        x="38"
        y="38"
        width="564"
        height="344"
        rx="24"
        stroke="rgba(255, 255, 255, 0.55)"
        strokeWidth="2"
        strokeDasharray="10 8"
        fill="none"
      />

      {/* Top Left Embossed Flap */}
      <g filter="url(#leather-grain)">
        <rect x="38" y="38" width="160" height="74" rx="20" fill="url(#wallet-flap-grad)" />
        <rect
          x="44"
          y="44"
          width="148"
          height="62"
          rx="16"
          stroke="rgba(255, 255, 255, 0.4)"
          strokeWidth="1.5"
          strokeDasharray="8 6"
          fill="none"
        />
      </g>

      {/* Card entering the slot (clipped to only reveal top 40% above slot) */}
      <g clipPath="url(#slot-card-clip)">
        <motion.g
          data-testid="wallet-slot-card"
          style={{ y: finalCardY, opacity: finalCardOpacity }}
        >
          <rect
            x="210"
            y={0}
            width="220"
            height={WALLET_CARD_HEIGHT}
            rx="8"
            fill="#ffffff"
            stroke="rgba(8, 48, 76, 0.08)"
            strokeWidth="1"
            filter="url(#card-shadow)"
          />
          {cardImageUrl && (
            <image
              href={cardImageUrl}
              x="230"
              y={4}
              width="180"
              height="36"
              preserveAspectRatio="xMidYMid meet"
            />
          )}
        </motion.g>
      </g>

      {/* Horizontal Card Slot */}
      <rect
        data-testid="wallet-slot"
        x="160"
        y={WALLET_SLOT_TOP}
        width="320"
        height="14"
        rx="7"
        fill="url(#wallet-slot-grad)"
        filter="url(#slot-inner-shadow)"
      />

      {/* Bottom Right Metal Snap Button */}
      <circle
        cx="560"
        cy="350"
        r="9"
        fill="url(#wallet-snap-grad)"
        stroke="rgba(0, 0, 0, 0.2)"
        strokeWidth="1"
      />
      <circle cx="560" cy="350" r="3.5" fill="#9b9589" />
    </svg>
  );
}

export default WalletArt;
