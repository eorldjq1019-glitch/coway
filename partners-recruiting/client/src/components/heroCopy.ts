export const DEFAULT_HERO_EYEBROW = "코웨이 공식 세컨드잡";
export const DEFAULT_HERO_HEADLINE = "0원으로 시작하는\n코웨이 소개 부업";
export const DEFAULT_HERO_STAT_LINE = "지인에게 코웨이 렌탈을 소개하고, 계약될 때마다 수수료를 받아요";

export interface HeroCopyInput {
  prop?: {
    eyebrow?: string;
    headline?: string;
    statLine?: string;
  };
  config?: {
    heroCopy?: {
      eyebrow?: string | null;
      headline?: string | null;
      statLine?: string | null;
    } | null;
  } | null;
  slide?: {
    eyebrow?: string | null;
    headline?: string | null;
    statLine?: string | null;
  } | null;
  defaults?: Partial<ResolvedHeroCopy>;
}

export interface ResolvedHeroCopy {
  eyebrow: string;
  headline: string;
  statLine: string;
}

export interface SplitHeadlineResult {
  lines: string[];
  leadLines: string[];
  lastLineRest: string;
  lastWord: string;
}

export function resolveHeroCopy({ prop, config, slide, defaults }: HeroCopyInput): ResolvedHeroCopy {
  const defaultEyebrow = defaults?.eyebrow ?? DEFAULT_HERO_EYEBROW;
  const defaultHeadline = defaults?.headline ?? DEFAULT_HERO_HEADLINE;
  const defaultStatLine = defaults?.statLine ?? DEFAULT_HERO_STAT_LINE;

  const eyebrow =
    (prop?.eyebrow && prop.eyebrow.trim()) ||
    (config?.heroCopy?.eyebrow && config.heroCopy.eyebrow.trim()) ||
    (slide?.eyebrow && slide.eyebrow.trim()) ||
    defaultEyebrow;

  const headline =
    (prop?.headline && prop.headline.trim()) ||
    (config?.heroCopy?.headline && config.heroCopy.headline.trim()) ||
    (slide?.headline && slide.headline.trim()) ||
    defaultHeadline;

  const statLine =
    (prop?.statLine && prop.statLine.trim()) ||
    (config?.heroCopy?.statLine && config.heroCopy.statLine.trim()) ||
    (slide?.statLine && slide.statLine.trim()) ||
    defaultStatLine;

  return { eyebrow, headline, statLine };
}

export function splitHeadline(text: string): SplitHeadlineResult {
  const trimmed = (text || "").trim();
  if (!trimmed) {
    return { lines: [], leadLines: [], lastLineRest: "", lastWord: "" };
  }

  const lines = trimmed.split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
  if (lines.length === 0) {
    return { lines: [], leadLines: [], lastLineRest: "", lastWord: "" };
  }

  const leadLines = lines.slice(0, -1);
  const lastLine = lines[lines.length - 1];
  const words = lastLine.split(/\s+/).filter((w) => w.length > 0);

  if (words.length <= 1) {
    return {
      lines,
      leadLines,
      lastLineRest: "",
      lastWord: words[0] || "",
    };
  }

  return {
    lines,
    leadLines,
    lastLineRest: words.slice(0, -1).join(" "),
    lastWord: words[words.length - 1],
  };
}
