import { ArabicText } from './ArabicText';

const ARABIC_RUN = /([؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿](?:[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿\s]*[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿])?)/;

function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/).flatMap((part, i) => {
    const bold = part.startsWith('**') && part.endsWith('**');
    const s = bold ? part.slice(2, -2) : part;
    const nodes = s.split(ARABIC_RUN).map((chunk, j) =>
      j % 2 === 1 ? <ArabicText key={`${i}-${j}`} text={chunk} size={1.35} /> : chunk,
    );
    return bold ? [<b key={i}>{nodes}</b>] : nodes;
  });
}

/** Explanation text: paragraphs separated by blank lines, **bold**, Arabic runs in the Arabic font. Lines starting with "- " become a list. */
export function RichText({ text }: { text: string }) {
  return (
    <div class="rich">
      {text.split(/\n\s*\n/).map((para) => {
        const lines = para.split('\n');
        if (lines.every((l) => l.trim().startsWith('- ')))
          return <ul>{lines.map((l) => <li>{inline(l.trim().slice(2))}</li>)}</ul>;
        return <p>{lines.map((l, i) => (i ? [<br />, inline(l)] : inline(l)))}</p>;
      })}
    </div>
  );
}
