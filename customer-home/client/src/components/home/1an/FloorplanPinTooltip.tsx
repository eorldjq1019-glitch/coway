import React from "react";

export interface FloorplanPinTooltipProps {
  label: string;
  className?: string;
}

export function FloorplanPinTooltip({ label, className = "" }: FloorplanPinTooltipProps) {
  return (
    <span className={`floorplan-pin-tooltip ${className}`.trim()}>
      {label}
    </span>
  );
}

export default FloorplanPinTooltip;
