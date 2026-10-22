export const DEFAULT_HERO_EYEBROW = "코웨이 공식 세컨드잡 모집";
export const DEFAULT_HERO_HEADLINE = "상담만 연결해도\n쌓이는 수수료";
export const DEFAULT_HERO_STAT_LINE = "초기 비용 0원, 자유로운 일정으로 시작하는 프리랜서 세컨드잡 회원";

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

export function resolveHeroCopy({ prop, config, slide }: HeroCopyInput): ResolvedHeroCopy {
  const eyebrow =
    (prop?.eyebrow && prop.eyebrow.trim()) ||
    (config?.heroCopy?.eyebrow && config.heroCopy.eyebrow.trim()) ||
    (slide?.eyebrow && slide.eyebrow.trim()) ||
    DEFAULT_HERO_EYEBROW;

  const headline =
    (prop?.headline && prop.headline.trim()) ||
    (config?.heroCopy?.headline && config.heroCopy.headline.trim()) ||
    (slide?.headline && slide.headline.trim()) ||
    DEFAULT_HERO_HEADLINE;

  const statLine =
    (prop?.statLine && prop.statLine.trim()) ||
    (config?.heroCopy?.statLine && config.heroCopy.statLine.trim()) ||
    (slide?.statLine && slide.statLine.trim()) ||
    DEFAULT_HERO_STAT_LINE;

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
