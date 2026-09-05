import React from "react";

interface RainbowWordProps {
  children: React.ReactNode;
  className?: string;
}

export function RainbowWord({ children, className = "" }: RainbowWordProps) {
  return (
    <span className={`rainbow-word ${className}`.trim()}>
      {children}
    </span>
  );
}

export default RainbowWord;
