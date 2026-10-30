import React from "react";

function renderInline(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  if (parts.length === 1) return text;
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

export function LegalMarkdown({ content }: { content: string }): React.ReactElement {
  if (!content || !content.trim()) {
    return <div className="legal-markdown-empty" />;
  }

  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const elements: React.ReactNode[] = [];

  let currentUl: string[] | null = null;
  let currentOl: string[] | null = null;

  const flushLists = () => {
    if (currentUl && currentUl.length > 0) {
      const items = currentUl;
      elements.push(
        <ul key={`ul-${elements.length}`} className="legal-md-ul my-2 list-disc pl-5 space-y-1">
          {items.map((item, idx) => (
            <li key={idx} className="legal-md-li leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>,
      );
      currentUl = null;
    }
    if (currentOl && currentOl.length > 0) {
      const items = currentOl;
      elements.push(
        <ol key={`ol-${elements.length}`} className="legal-md-ol my-2 list-decimal pl-5 space-y-1">
          {items.map((item, idx) => (
            <li key={idx} className="legal-md-li leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ol>,
      );
      currentOl = null;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      flushLists();
      continue;
    }

    if (line.startsWith("### ")) {
      flushLists();
      elements.push(
        <h4 key={`h4-${elements.length}`} className="text-sm font-bold mt-4 mb-1">
          {renderInline(line.slice(4))}
        </h4>,
      );
      continue;
    }

    if (line.startsWith("## ")) {
      flushLists();
      elements.push(
        <h3 key={`h3-${elements.length}`} className="text-base font-bold mt-6 mb-2">
          {renderInline(line.slice(3))}
        </h3>,
      );
      continue;
    }

    if (line.startsWith("# ")) {
      flushLists();
      elements.push(
        <h2 key={`h2-${elements.length}`} className="text-lg font-extrabold mt-8 mb-3">
          {renderInline(line.slice(2))}
        </h2>,
      );
      continue;
    }

    const ulMatch = line.match(/^[-*]\s+(.*)$/);
    if (ulMatch) {
      if (currentOl) flushLists();
      if (!currentUl) currentUl = [];
      currentUl.push(ulMatch[1]);
      continue;
    }

    const olMatch = line.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      if (currentUl) flushLists();
      if (!currentOl) currentOl = [];
      currentOl.push(olMatch[1]);
      continue;
    }

    flushLists();
    elements.push(
      <p key={`p-${elements.length}`} className="text-xs sm:text-sm text-foreground/80 leading-relaxed my-2">
        {renderInline(line)}
      </p>,
    );
  }

  flushLists();

  return <div className="legal-markdown-root">{elements}</div>;
}
