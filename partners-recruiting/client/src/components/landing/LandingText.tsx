import React from "react";
import { LANDING_TEXT_FIELD_MAP } from "@shared/landingTexts";
import { useLandingTexts } from "./useLandingTexts";

export interface LandingTextProps {
  k: string;
  as?: React.ElementType;
  className?: string;
}

function parseFormattedText(text: string, highlightClass?: string): React.ReactNode[] {
  const lines = text.split("\n");
  const nodes: React.ReactNode[] = [];

  lines.forEach((line, lineIndex) => {
    if (lineIndex > 0) {
      nodes.push(<br key={`br-${lineIndex}`} />);
    }

    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    parts.forEach((part, partIndex) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        const content = part.slice(2, -2);
        nodes.push(
          <span key={`hl-${lineIndex}-${partIndex}`} className={highlightClass}>
            {content}
          </span>
        );
      } else if (part.length > 0) {
        nodes.push(part);
      }
    });
  });

  return nodes;
}

export function LandingText({ k, as: Component, className }: LandingTextProps) {
  const texts = useLandingTexts();
  const field = LANDING_TEXT_FIELD_MAP.get(k);
  if (!field) return null;

  const value = texts[k] ?? field.default;
  if (!value) return null;

  const content = parseFormattedText(value, field.highlightClass);

  if (Component) {
    return <Component className={className}>{content}</Component>;
  }

  return <>{content}</>;
}
