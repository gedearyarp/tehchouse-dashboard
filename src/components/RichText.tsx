/** Renders plain text where lines starting with "- " or "• " become a bullet list. */
export function RichText({ text, className = "" }: { text: string; className?: string }) {
  const blocks: ({ type: "p"; text: string } | { type: "ul"; items: string[] })[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    const bullet = line.match(/^\s*[-•*]\s+(.*)$/);
    const last = blocks.at(-1);
    if (bullet) {
      if (last?.type === "ul") last.items.push(bullet[1]);
      else blocks.push({ type: "ul", items: [bullet[1]] });
    } else if (line.trim()) {
      if (last?.type === "p" && last.text) last.text += `\n${line}`;
      else if (last?.type === "p") last.text = line;
      else blocks.push({ type: "p", text: line });
    } else {
      blocks.push({ type: "p", text: "" });
    }
  }
  return (
    <div className={`space-y-2 ${className}`}>
      {blocks
        .filter((b) => b.type === "ul" || b.text)
        .map((b, i) =>
          b.type === "ul" ? (
            <ul key={i} className="space-y-1.5">
              {b.items.map((item, j) => (
                <li key={j} className="flex gap-3">
                  <span className="mt-[0.6em] h-[5px] w-[5px] shrink-0 bg-ink-4" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p key={i} className={`whitespace-pre-wrap ${isLabel(b.text) ? "pt-2 font-medium text-ink" : ""}`}>
              {b.text}
            </p>
          ),
        )}
    </div>
  );
}

/** A short line ending in a colon, like "Done when:", introduces the list below it. */
function isLabel(text: string) {
  return text.length <= 40 && !text.includes("\n") && text.trimEnd().endsWith(":");
}
