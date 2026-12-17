/**
 * Reading of vocalized Arabic in Cyrillic, by the scheme of the «Беглое чтение»
 * section (cards of lessons r0.1–r0.8). tests/translit.test.ts pins it to every
 * hand-written reading in that section.
 */

const FATHA = '\u064E', DAMMA = '\u064F', KASRA = '\u0650', SUKUN = '\u0652', SHADDA = '\u0651';
const FATHATAN = '\u064B', DAMMATAN = '\u064C', KASRATAN = '\u064D', DAGGER = '\u0670';
const MARKS = new Set([FATHA, DAMMA, KASRA, SUKUN, SHADDA, FATHATAN, DAMMATAN, KASRATAN, DAGGER]);
const ALIF = 'ا', WASLA = 'ٱ', MAQSURA = 'ى', MADDA = 'آ', LAM = 'ل', HA = 'ه', WAW = 'و', YA = 'ي', TA_M = 'ة';
const FA = 'ف';
/** Nouns that open with a wasl alif, by their first two letters after it: اسم ابن امرؤ اثن. */
const WASL_NOUNS = new Set(['سم', 'بن', 'مر', 'ثن']);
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

const NUN = 'ن', BA = 'ب';
/** Nun with no vowel of its own (sukun written or not). */
const isNunSakin = (u?: Unit) => !!u && u.ch === NUN && vowelOf(u) === '' && !u.marks.has(SHADDA);

/** Reads letters from `from` on. Index 0 of the word is its start (no ʼ for hamza there). With `tajwid`, نْب reads «мб». */
function readLetters(us: Unit[], from: number, tajwid = false): string {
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
    } else if (tajwid && isNunSakin(u) && us[i + 1]?.ch === BA) {
      piece = 'м';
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

/** The article after a proclitic, as one reading: «ль-» before a moon letter, the doubled sun letter, «л-» on a shadda lam. `at` is the article's lam. */
function articleCore(us: Unit[], at: number, tajwid: boolean): string {
  const lam = us[at];
  const strip = (u: Unit): Unit => ({ ch: u.ch, marks: new Set([...u.marks].filter((m) => m !== SHADDA)) });
  const blank: Unit = { ch: '', marks: new Set() };
  if (lam.marks.has(SHADDA)) return 'л-' + readLetters([blank, strip(lam), ...us.slice(at + 1)], 1, tajwid);
  const first = us[at + 1];
  if (first.marks.has(SHADDA) && LETTERS[first.ch])
    return LETTERS[first.ch] + '-' + readLetters([blank, strip(first), ...us.slice(at + 2)], 1, tajwid);
  return 'ль-' + readLetters([blank, ...us.slice(at + 1)], 1, tajwid);
}

function readWord(us: Unit[], tajwid = false): Word {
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
    const core = articleCore(us, pro + 1, tajwid);
    if (pro) return { kind: 'plain', text: readLetters(us.slice(0, 1), 0) + core };
    return { kind: 'wasl', core, atStart: 'а' + core };
  }
  // لِ + the article, whose alif is not written: لِلْمُتَّقِينَ «лиль-муттак̣иина», لِلنَّاسِ «лин-нааси».
  if (n > 3 && us[0].ch === LAM && vowelOf(us[0]) === 'и' && isLam(us[1]) && (vowelOf(us[1]) === '' || us[1].marks.has(SHADDA)))
    return { kind: 'plain', text: 'ли' + articleCore(us, 1, tajwid) };
  // A proclitic before a wasl alif: the alif is silent, the proclitic's vowel carries the word (بِاسْمِ «бисми»).
  // A shadda after the alif only for و and ف: كَافَّةً has a long «аа».
  const after = us[2];
  if (n > 2 && PROCLITICS.has(us[0].ch) && vowelOf(us[0]) !== '' && isBareAlif(us[1]) && after
    && (after.marks.has(SUKUN) || (after.marks.has(SHADDA) && (us[0].ch === WAW || us[0].ch === FA))))
    return { kind: 'plain', text: readLetters(us.slice(0, 1), 0) + readLetters(us, 2, tajwid) };
  // Any other word that starts with a bare alif: alif al-wasl. Starting on it, a verb whose third letter has
  // damma opens with «у» (اعْبُدُوا «уʻбудуу»); other verbs and the nouns اسم ابن امرؤ اثن open with «и».
  if (n > 1 && isBareAlif(us[0])) {
    const core = readLetters(us, 1, tajwid);
    const third = us[1].marks.has(SHADDA) ? us[1] : us[2];
    const noun = WASL_NOUNS.has(us[1].ch + (us[2]?.ch ?? ''));
    return { kind: 'wasl', core, atStart: (third?.marks.has(DAMMA) && !noun ? 'у' : 'и') + core };
  }
  return { kind: 'plain', text: readLetters(us, 0, tajwid) };
}

const TANWINS = [FATHATAN, DAMMATAN, KASRATAN];
/** The word ends in nun sakin or tanwin (also tanwin fath before a written alif or alif maqsura). */
function endsInNasal(us: Unit[]): boolean {
  const last = us[us.length - 1];
  if (!last) return false;
  if (isNunSakin(last) || TANWINS.some((m) => last.marks.has(m))) return true;
  return (last.ch === ALIF || last.ch === MAQSURA) && us.length > 1 && us[us.length - 2].marks.has(FATHATAN);
}

/** Letters that take in a word-final nun sakin or tanwin (idgham), and the letter that turns it into «м» (iqlab). */
const IDGHAM = new Set(['ي', 'ن', 'م', 'و', 'ل', 'ر']);

function joinWasl(prev: string, core: string, allah: boolean): string {
  if (/(аа|ии|уу)$/.test(prev)) {
    const short = prev.slice(0, -1);
    return allah ? `${short}-${core}` : short + core;
  }
  if (/[аиу]$/.test(prev)) return `${prev}-${core}`;
  return `${prev === 'мин' ? 'мина' : prev + 'и'}-${core}`;
}

/**
 * Reading of `ar`. `pause`: the last word is read at a stop. `tajwid`: a word-final nun sakin or tanwin
 * merges into a following ي ن م و ل ر («май-йак̣уулу») and becomes «м» before ب («мим-баʻди»), also inside a word.
 */
export function readingOf(ar: string, opts: { pause?: boolean; tajwid?: boolean } = {}): string {
  const words = ar.trim().split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let nasal = false; // the previous word ends in nun sakin or tanwin, with no punctuation after it
  words.forEach((raw, idx) => {
    let us = units(raw);
    let tail = '';
    while (us.length > 0 && PUNCT[us[us.length - 1].ch] !== undefined) tail = PUNCT[us.pop()!.ch] + tail;
    const bare = us.map((u) => u.ch + [...u.marks].join('')).join('');
    const special = SPECIAL[raw.replace(/[؟?،,]+$/, '')] ?? SPECIAL[bare];
    if (opts.pause && idx === words.length - 1 && !special) us = pauseUnits(us);
    const w: Word = special ? { kind: 'plain', text: special } : readWord(us, !!opts.tajwid);
    const first = us[0]?.ch ?? '';
    const merge = opts.tajwid && nasal && w.kind === 'plain' && (IDGHAM.has(first) || first === BA) && out[out.length - 1].endsWith('н');
    nasal = !special && tail === '' && endsInNasal(us);
    if (merge) out[out.length - 1] = out[out.length - 1].slice(0, -1) + (first === BA ? 'м' : LETTERS[first]) + '-' + w.text + tail;
    else if (w.kind === 'plain') out.push(w.text + tail);
    else if (out.length === 0) out.push(w.atStart + tail);
    else out[out.length - 1] = joinWasl(out[out.length - 1], w.core, !!w.allah) + tail;
  });
  return out.join(' ');
}
