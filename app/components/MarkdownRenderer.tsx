"use client";

import React from "react";

/**
 * Strips markdown tokens for compact 1-line table summaries.
 */
export function stripMarkdownSummary(markdown: string): string {
  return markdown
    .replace(/^#+\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^[-*]\s+(\[[ xX]\]\s+)?/gm, "")
    .replace(/\n+/g, " ")
    .trim();
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={index} className="italic text-slate-700">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={index}
          className="rounded bg-slate-100 border border-slate-200/80 px-1.5 py-0.5 font-mono text-[12px] text-[#162338]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={index}>{part}</React.Fragment>;
  });
}

export function MarkdownRenderer({
  content,
  className = "",
}: {
  content: string;
  className?: string;
}) {
  if (!content.trim()) {
    return (
      <p className="text-sm italic text-slate-400">No description provided.</p>
    );
  }

  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: React.ReactNode[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length > 0) {
      blocks.push(
        <ul
          key={`${keyPrefix}-list`}
          className="my-2 space-y-1.5 pl-4 list-disc marker:text-[#c89d3c]"
        >
          {listItems}
        </ul>
      );
      listItems = [];
    }
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();

    if (!line) {
      flushList(`empty-${idx}`);
      return;
    }

    if (line.startsWith("### ")) {
      flushList(`h3-${idx}`);
      blocks.push(
        <h4
          key={`h3-${idx}`}
          className="mt-3 mb-1 text-xs font-bold uppercase tracking-wider text-[#243b5a]"
        >
          {renderInlineMarkdown(line.slice(4))}
        </h4>
      );
      return;
    }

    if (line.startsWith("> ")) {
      flushList(`quote-${idx}`);
      blocks.push(
        <blockquote
          key={`quote-${idx}`}
          className="my-2 border-l-3 border-[#d4a843] bg-amber-50/50 pl-3 py-1.5 text-xs italic text-slate-700 rounded-r-lg"
        >
          {renderInlineMarkdown(line.slice(2))}
        </blockquote>
      );
      return;
    }

    if (line.startsWith("- ") || line.startsWith("* ")) {
      const itemBody = line.slice(2).trim();
      if (itemBody.startsWith("[x] ") || itemBody.startsWith("[X] ")) {
        listItems.push(
          <li key={`li-${idx}`} className="text-sm text-slate-700 leading-relaxed list-none -ml-4 flex items-start gap-2">
            <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-emerald-600 text-[10px] font-bold text-white">
              ✓
            </span>
            <span className="line-through text-slate-500">
              {renderInlineMarkdown(itemBody.slice(4))}
            </span>
          </li>
        );
      } else if (itemBody.startsWith("[ ] ")) {
        listItems.push(
          <li key={`li-${idx}`} className="text-sm text-slate-700 leading-relaxed list-none -ml-4 flex items-start gap-2">
            <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 rounded border border-slate-300 bg-white" />
            <span>{renderInlineMarkdown(itemBody.slice(4))}</span>
          </li>
        );
      } else {
        listItems.push(
          <li key={`li-${idx}`} className="text-sm text-slate-700 leading-relaxed">
            {renderInlineMarkdown(itemBody)}
          </li>
        );
      }
      return;
    }

    flushList(`p-${idx}`);
    blocks.push(
      <p key={`p-${idx}`} className="text-sm text-slate-700 leading-relaxed">
        {renderInlineMarkdown(line)}
      </p>
    );
  });

  flushList("final");

  return <div className={`space-y-2 ${className}`}>{blocks}</div>;
}
