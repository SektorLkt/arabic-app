/** Abu Adel translation: (…) words added for coherence, […] explanations — both shown muted. */
export function Translation({ text }: { text: string }) {
  const parts: { t: string; cls: string }[] = [];
  let buf = '';
  let depth = 0;
  let open = '';
  for (const ch of text) {
    if (depth === 0 && (ch === '(' || ch === '[')) {
      if (buf) parts.push({ t: buf, cls: '' });
      buf = ch;
      open = ch;
      depth = 1;
    } else if (depth > 0) {
      buf += ch;
      if (ch === open) depth++;
      else if ((open === '(' && ch === ')') || (open === '[' && ch === ']')) {
        depth--;
        if (depth === 0) {
          parts.push({ t: buf, cls: open === '(' ? 'tr-add' : 'tr-note' });
          buf = '';
        }
      }
    } else buf += ch;
  }
  if (buf) parts.push({ t: buf, cls: depth > 0 ? (open === '(' ? 'tr-add' : 'tr-note') : '' });
  return <p class="translation">{parts.map((p) => (p.cls ? <span class={p.cls}>{p.t}</span> : p.t))}</p>;
}
