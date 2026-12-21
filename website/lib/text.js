// The bot's replies use Discord formatting (**bold**, `code`, -# small). This turns them into page text.
import { Fragment } from "react";

function inline(line, k) {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**")) return <strong key={`${k}-${i}`}>{p.slice(2, -2)}</strong>;
    if (p.startsWith("`") && p.endsWith("`")) return <code key={`${k}-${i}`}>{p.slice(1, -1)}</code>;
    return <Fragment key={`${k}-${i}`}>{p}</Fragment>;
  });
}

export function BotText({ text, className }) {
  const lines = String(text || "").split("\n").filter((l) => l.trim() !== "");
  return (
    <div className={className}>
      {lines.map((l, i) =>
        l.startsWith("-# ") ? (
          <p key={i} className="small">{inline(l.slice(3), i)}</p>
        ) : (
          <p key={i}>{inline(l.replace(/^#+\s/, ""), i)}</p>
        ),
      )}
    </div>
  );
}
