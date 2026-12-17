/**
 * Reading of vocalized Arabic in Cyrillic, by the scheme of the «Беглое чтение»
 * section (cards of lessons r0.1–r0.8). tests/translit.test.ts pins it to every
 * hand-written reading in that section.
 */

const FATHA = '\u064E', DAMMA = '\u064F', KASRA = '\u0650', SUKUN = '\u0652', SHADDA = '\u0651';
const FATHATAN = '\u064B', DAMMATAN = '\u064C', KASRATAN = '\u064D', DAGGER = '\u0670';
const MARKS = new Set([FATHA, DAMMA, KASRA, SUKUN, SHADDA, FATHATAN, DAMMATAN, KASRATAN, DAGGER]);
const ALIF = 'ا', WASLA = 'ٱ', MAQSURA = 'ى', MADDA = 'آ', LAM = 'ل', HA = 'ه', WAW = 'و', YA = 'ي', TA_M = 'ة';
const HAMZAS = new Set(['أ', 'إ', 'ؤ', 'ئ', 'ء']);
const PUNCT: Record<string, string> = { '؟': '?', '?': '?', '،': ',', ',': ',' };

const LETTERS: Record<string, string> = {
  'ب': 'б', 'ت': 'т', 'ث': 'с̱', 'ج': 'дж', 'ح': 'х̣', 'خ': 'х', 'د': 'д', 'ذ': 'з̱', 'ر': 'р', 'ز': 'з',
  'س': 'с', 'ش': 'ш', 'ص': 'с̣', 'ض': 'д̣', 'ط': 'т̣', 'ظ': 'з̣', 'ع': 'ʻ', 'غ': 'г̣', 'ف': 'ф', 'ق': 'к̣',
  'ك': 'к', 'ل': 'л', 'م': 'м', 'ن': 'н', 'ه': 'һ', 'و': 'в', 'ي': 'й', 'ة': 'т',
};

/** Whole words that the letter rules would misread. */
const SPECIAL: Record<string, string> = {
  'أَنَا': 'ана',
  'أُولٰئِكَ': 'улааʼика',
};

/** Letters that join the next word as one written word (وَ، فَ، بِ، كَ، لِ). */
const PROCLITICS = new Set(['و', 'ف', 'ب', 'ك', 'ل']);

interface Unit { ch: string; marks: Set<string> }

function units(word: string): Unit[] {
  const out: Unit[] = [];
  for (const ch of word) {
    if (ch === '\u0640') continue;
    if (MARKS.has(ch) && out.length > 0) out[out.length - 1].marks.add(ch);
    else out.push({ ch, marks: new Set() });
  }
  return out;
}

function vowelOf(u: Unit): string {
  if (u.marks.has(FATHATAN)) return 'ан';
  if (u.marks.has(DAMMATAN)) return 'ун';
  if (u.marks.has(KASRATAN)) return 'ин';
  if (u.marks.has(DAGGER)) return 'аа';
  if (u.marks.has(FATHA)) return 'а';
  if (u.marks.has(DAMMA)) return 'у';
  if (u.marks.has(KASRA)) return 'и';
  return '';
}

const hasVowel = (u: Unit) => vowelOf(u) !== '' || u.marks.has(SHADDA);
const double = (t: string) => (t === 'дж' ? 'ддж' : t + t);

/** Reads letters from `from` on. Index 0 of the word is its start (no ʼ for hamza there). */
function readLetters(us: Unit[], from: number): string {
  let out = '';
  let prev = ''; // short vowel of the previous letter: а, и, у or ''
  let prevTanwinA = false;
  let prevMaddWaw = false;
  for (let i = from; i < us.length; i++) {
    const u = us[i];
    const v = vowelOf(u);
    const last = i === us.length - 1;
    let piece: string;
    let madd = false;
    if (u.ch === ALIF || u.ch === WASLA) {
      if (i === 0) piece = v;
      else if (u.marks.has(FATHATAN)) piece = 'ан';
      else if (prevTanwinA || (last && prevMaddWaw)) piece = '';
      else piece = prev === 'а' ? 'а' : 'аа';
      madd = true;
    } else if (u.ch === MAQSURA) {
      piece = prevTanwinA ? '' : prev === 'а' ? 'а' : 'аа';
      madd = true;
    } else if (u.ch === MADDA) {
      piece = i === 0 ? 'аа' : 'ʼаа';
      madd = true;
    } else if (HAMZAS.has(u.ch)) {
      const own = v || (i === 0 ? (u.ch === 'إ' ? 'и' : 'а') : '');
      piece = (i === 0 ? '' : 'ʼ') + own;
    } else if ((u.ch === WAW || u.ch === YA) && !hasVowel(u) && prev === (u.ch === WAW ? 'у' : 'и')) {
      piece = u.ch === WAW ? 'у' : 'и';
      madd = true;
    } else if (LETTERS[u.ch]) {
      const t = LETTERS[u.ch];
      piece = (u.marks.has(SHADDA) ? double(t) : t) + v;
    } else {
      piece = u.ch; // unknown: left as is, so callers can see it
    }
    out += piece;
    prevMaddWaw = madd && u.ch === WAW;
    prevTanwinA = u.marks.has(FATHATAN) && u.ch !== ALIF;
    prev = madd ? '' : v === 'аа' ? '' : v.length === 1 ? v : '';
  }
  return out;
}

/** At a stop the last word loses its final short vowel and tanwin; ة falls silent; -an becomes -aa. */
function pauseUnits(us: Unit[]): Unit[] {
  const a = us.map((u) => ({ ch: u.ch, marks: new Set(u.marks) }));
  if (a.length === 0) return a;
  let last = a[a.length - 1];
  if (last.ch === TA_M) {
    a.pop();
    return a;
  }
  if ((last.ch === ALIF || last.ch === MAQSURA) && a.length > 1 && a[a.length - 2].marks.has(FATHATAN)) {
    const p = a[a.length - 2];
    p.marks.delete(FATHATAN);
    p.marks.add(FATHA);
    if (last.ch === MAQSURA) a[a.length - 1] = { ch: ALIF, marks: new Set() };
    return a;
  }
  if (last.marks.has(FATHATAN)) {
    last.marks.delete(FATHATAN);
    last.marks.add(FATHA);
    a.push({ ch: ALIF, marks: new Set() });
    return a;
  }
  last = a[a.length - 1];
  for (const m of [FATHA, DAMMA, KASRA, DAMMATAN, KASRATAN]) last.marks.delete(m);
  return a;
}

const isBareAlif = (u?: Unit) => !!u && (u.ch === ALIF || u.ch === WASLA) && vowelOf(u) === '';
const isLam = (u?: Unit) => !!u && u.ch === LAM;
const isShaddaLam = (u?: Unit) => isLam(u) && u!.marks.has(SHADDA);

type Word =
  | { kind: 'plain'; text: string }
  | { kind: 'wasl'; core: string; atStart: string; allah?: boolean };

function allahVowel(u: Unit): string {
  return vowelOf(u).replace('аа', 'а');
}

function readWord(us: Unit[]): Word {
  const n = us.length;
  // The name of Allah: (proclitic)ا ل لّ ه, or لِ لّ ه.
  if (n === 4 && isBareAlif(us[0]) && isLam(us[1]) && isShaddaLam(us[2]) && us[3].ch === HA) {
    const v = allahVowel(us[3]);
    return { kind: 'wasl', core: 'Ллаһ' + v, atStart: 'Аллаһ' + v, allah: true };
  }
  if (n === 5 && PROCLITICS.has(us[0].ch) && isBareAlif(us[1]) && isLam(us[2]) && isShaddaLam(us[3]) && us[4].ch === HA) {
    return { kind: 'plain', text: readLetters(us.slice(0, 1), 0) + '-Ллаһ' + allahVowel(us[4]) };
  }
  if (n === 3 && us[0].ch === LAM && vowelOf(us[0]) === 'и' && isShaddaLam(us[1]) && us[2].ch === HA) {
    return { kind: 'plain', text: 'ли-Ллаһ' + allahVowel(us[2]) };
  }
  // The article, possibly after a proclitic written in the same word.
  const pro = n > 3 && PROCLITICS.has(us[0].ch) && vowelOf(us[0]) !== '' && isBareAlif(us[1]) && isLam(us[2]) ? 1 : 0;
  if (n > 2 + pro && isBareAlif(us[pro]) && isLam(us[pro + 1])) {
    const lam = us[pro + 1];
    let core: string;
    if (lam.marks.has(SHADDA)) {
      const rest = us.slice(pro + 1).map((u, i) => (i === 0 ? { ch: u.ch, marks: new Set([...u.marks].filter((m) => m !== SHADDA)) } : u));
      core = 'л-' + readLetters([{ ch: '', marks: new Set() }, ...rest], 1);
    } else {
      const first = us[pro + 2];
      if (first.marks.has(SHADDA) && LETTERS[first.ch]) {
        const rest = us.slice(pro + 2).map((u, i) => (i === 0 ? { ch: u.ch, marks: new Set([...u.marks].filter((m) => m !== SHADDA)) } : u));
        core = LETTERS[first.ch] + '-' + readLetters([{ ch: '', marks: new Set() }, ...rest], 1);
      } else {
        core = 'ль-' + readLetters([{ ch: '', marks: new Set() }, ...us.slice(pro + 2)], 1);
      }
    }
    if (pro) return { kind: 'plain', text: readLetters(us.slice(0, 1), 0) + core };
    return { kind: 'wasl', core, atStart: 'а' + core };
  }
  // Any other word that starts with a bare alif: alif al-wasl.
  if (n > 1 && isBareAlif(us[0])) {
    const core = readLetters(us, 1);
    return { kind: 'wasl', core, atStart: 'и' + core };
  }
  return { kind: 'plain', text: readLetters(us, 0) };
}

function joinWasl(prev: string, core: string, allah: boolean): string {
  if (/(аа|ии|уу)$/.test(prev)) {
    const short = prev.slice(0, -1);
    return allah ? `${short}-${core}` : short + core;
  }
  if (/[аиу]$/.test(prev)) return `${prev}-${core}`;
  return `${prev === 'мин' ? 'мина' : prev + 'и'}-${core}`;
}

export function readingOf(ar: string, opts: { pause?: boolean } = {}): string {
  const words = ar.trim().split(/\s+/).filter(Boolean);
  const out: string[] = [];
  words.forEach((raw, idx) => {
    let us = units(raw);
    let tail = '';
    while (us.length > 0 && PUNCT[us[us.length - 1].ch] !== undefined) tail = PUNCT[us.pop()!.ch] + tail;
    const bare = us.map((u) => u.ch + [...u.marks].join('')).join('');
    const special = SPECIAL[raw.replace(/[؟?،,]+$/, '')] ?? SPECIAL[bare];
    if (opts.pause && idx === words.length - 1 && !special) us = pauseUnits(us);
    const w: Word = special ? { kind: 'plain', text: special } : readWord(us);
    if (w.kind === 'plain') out.push(w.text + tail);
    else if (out.length === 0) out.push(w.atStart + tail);
    else out[out.length - 1] = joinWasl(out[out.length - 1], w.core, !!w.allah) + tail;
  });
  return out.join(' ');
}
