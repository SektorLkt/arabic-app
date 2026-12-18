import type { Course, Exercise, Lesson, QuranData, Section, SurahStudy, Track } from './schema';
import { TRACK_ORDER } from './schema';
import { hasArabic, plainAr, quranTokens, stripHarakat, tokensWithoutHarakat } from '../lib/arabic';

/** Arabic strings of an exercise that must carry harakat (prompts and explanations are prose). */
function arabicStrings(ex: Exercise): string[] {
  switch (ex.kind) {
    case 'choice':
      return [ex.ar ?? '', ex.audio ?? '', ...ex.options];
    case 'tiles':
      return [...ex.answer, ...ex.distractors];
    case 'typed':
      return ex.accept;
    case 'match':
      return ex.pairs.flat();
    case 'speak':
    case 'write':
      return [ex.ar];
    case 'passage':
      return [...ex.lines.map((l) => l.ar), ...ex.questions.flatMap((q) => q.options)];
    case 'spot':
      return [ex.ar];
  }
}

function checkChoice(where: string, options: string[], answer: number, out: string[]) {
  if (answer < 0 || answer >= options.length) out.push(`${where}: индекс ответа ${answer} вне вариантов`);
  if (new Set(options).size !== options.length) out.push(`${where}: варианты повторяются`);
}

function visibleTracks(track: Track): Track[] {
  if (track === 'reading') return ['reading'];
  if (track === 'main') return ['reading', 'main'];
  if (track === 'tajwid') return ['reading', 'tajwid'];
  return ['reading', 'quran'];
}

/** Tracks taught like the reading track: no new words per lesson, reading hints and time limits allowed. */
const readingLike = (track: Track) => track === 'reading' || track === 'tajwid';

/** `[`…`]` highlight markup: balanced and not nested. */
function bracketsOk(s: string): boolean {
  let open = false;
  for (const c of s) {
    if (c === '[') {
      if (open) return false;
      open = true;
    } else if (c === ']') {
      if (!open) return false;
      open = false;
    }
  }
  return !open;
}

/** More than one Arabic letter in some word: a Quran fragment, not a lone letter or sign. */
function isFragment(s: string): boolean {
  return plainAr(s).split(/\s+/).some((w) => [...stripHarakat(w)].filter((c) => hasArabic(c)).length > 1);
}

interface Quoted { ar: string; ref?: string; uthmani?: boolean }

/** Checks an Arabic example of the tajwid track against the verse it claims to quote. */
function checkQuote(where: string, q: Quoted, quran: QuranData, out: string[]) {
  if (!q.ref) {
    if (isFragment(q.ar)) out.push(`${where}: у примера «${plainAr(q.ar)}» нет ссылки на аят`);
    return;
  }
  const v = quran.verses[q.ref];
  if (!v) {
    out.push(`${where}: аят ${q.ref} не найден в тексте Корана`);
    return;
  }
  const text = q.uthmani ? v.uth : v.ar;
  if (text === undefined) {
    out.push(`${where}: для аята ${q.ref} нет османского текста`);
    return;
  }
  if (!text.normalize('NFC').includes(plainAr(q.ar).normalize('NFC')))
    out.push(`${where}: пример «${plainAr(q.ar)}» не совпадает с текстом аята ${q.ref}`);
}

export function sortedSections(course: Course): Section[] {
  return [...course.sections].sort(
    (a, b) => TRACK_ORDER.indexOf(a.track) - TRACK_ORDER.indexOf(b.track) || a.order - b.order,
  );
}

export function validateCourse(course: Course, surahs: Record<number, SurahStudy>, quran: QuranData): string[] {
  const out: string[] = [];
  const sections = sortedSections(course);
  const wordIds = new Set<string>();
  const lessonIds = new Set<string>();
  const introduced: Record<Track, Set<string>> = { reading: new Set(), main: new Set(), quran: new Set(), tajwid: new Set() };

  for (const sec of sections) {
    const vocab = new Map(sec.vocab.map((w) => [w.id, w]));
    for (const w of sec.vocab) {
      if (wordIds.has(w.id)) out.push(`Слово ${w.id}: id повторяется`);
      wordIds.add(w.id);
      for (const t of tokensWithoutHarakat(w.ar)) out.push(`Слово ${w.id}: «${t}» без огласовки`);
      if (w.example) {
        const key = `${w.example.s}:${w.example.a}`;
        const v = quran.verses[key];
        if (!v) out.push(`Слово ${w.id}: аят ${key} не найден в тексте Корана`);
        else if (w.example.w >= quranTokens(v.ar).length) out.push(`Слово ${w.id}: в аяте ${key} нет токена ${w.example.w}`);
      }
    }

    for (const lesson of sec.lessons) {
      const where = `Урок ${lesson.id}`;
      if (lessonIds.has(lesson.id)) out.push(`${where}: id повторяется`);
      lessonIds.add(lesson.id);
      validateLesson(sec, lesson, vocab, where, out);
      validateMarkup(sec, lesson, quran, where, out);

      for (const tag of lesson.introduces) introduced[sec.track].add(tag);
      const seen = new Set(visibleTracks(sec.track).flatMap((t) => [...introduced[t]]));
      for (const tag of lesson.uses) if (!seen.has(tag)) out.push(`${where}: правило «${tag}» используется до объяснения`);

      if (lesson.surah !== undefined) validateSurah(lesson.surah, surahs, quran, where, out);
    }
  }
  return out;
}

function validateLesson(sec: Section, lesson: Lesson, vocab: Map<string, unknown>, where: string, out: string[]) {
  for (const id of lesson.words) if (!vocab.has(id)) out.push(`${where}: слова ${id} нет в словаре раздела`);
  const needsWords = !readingLike(sec.track) && lesson.surah === undefined;
  if (needsWords && (lesson.words.length < 5 || lesson.words.length > 8))
    out.push(`${where}: новых слов ${lesson.words.length}, нужно 5–8`);
  if (readingLike(sec.track) && lesson.words.length > 8) out.push(`${where}: новых слов больше 8`);

  const bare = (s: string) => (lesson.noHarakat ? [] : tokensWithoutHarakat(s));
  for (const card of lesson.cards)
    for (const ex of card.examples ?? []) for (const t of bare(ex.ar)) out.push(`${where}: «${t}» без огласовки (пример)`);

  lesson.exercises.forEach((ex, i) => {
    const w = `${where}, упражнение ${i + 1}`;
    for (const s of arabicStrings(ex)) if (hasArabic(s)) for (const t of bare(s)) out.push(`${w}: «${t}» без огласовки`);
    if (ex.kind === 'choice') {
      checkChoice(w, ex.options, ex.answer, out);
      if (ex.hint !== undefined && !readingLike(sec.track)) out.push(`${w}: подсказка чтения разрешена только в разделах чтения и таджвида`);
      if (ex.timeLimit !== undefined && !readingLike(sec.track)) out.push(`${w}: ограничение времени разрешено только в разделах чтения и таджвида`);
    }
    if (ex.kind === 'passage') ex.questions.forEach((q, j) => checkChoice(`${w}, вопрос ${j + 1}`, q.options, q.answer, out));
    if ((ex.kind === 'choice' || ex.kind === 'tiles' || ex.kind === 'typed') && !ex.explain.trim())
      out.push(`${w}: нужно объяснение ошибки`);
  });
}

/** Highlight brackets (tajwid only, balanced) and verse references of quoted examples (any track that gives a ref). */
function validateMarkup(sec: Section, lesson: Lesson, quran: QuranData, where: string, out: string[]) {
  const tajwid = sec.track === 'tajwid';
  const marked = (w: string, s: string) => {
    if (!/[[\]]/.test(s)) return;
    if (!tajwid) out.push(`${w}: скобки подсветки разрешены только в разделе таджвида`);
    else if (!bracketsOk(s)) out.push(`${w}: скобки подсветки не парные или вложены: «${s}»`);
  };
  lesson.cards.forEach((card) =>
    (card.examples ?? []).forEach((e) => {
      marked(`${where} (пример)`, e.ar);
      if (tajwid || e.ref) checkQuote(`${where} (пример)`, e, quran, out);
    }),
  );
  lesson.exercises.forEach((ex, i) => {
    const w = `${where}, упражнение ${i + 1}`;
    for (const s of arabicStrings(ex)) marked(w, s);
    if (ex.kind === 'choice' && ex.ar && (tajwid || ex.ref)) checkQuote(w, { ar: ex.ar, ref: ex.ref, uthmani: ex.uthmani }, quran, out);
    if (ex.kind === 'spot') {
      if (!tajwid) out.push(`${w}: упражнение «нажмите слова» разрешено только в разделе таджвида`);
      if (/[[\]]/.test(ex.ar)) out.push(`${w}: в упражнении «нажмите слова» скобки подсветки не нужны`);
      checkQuote(w, ex, quran, out);
      const n = quranTokens(ex.ar).length;
      for (const i of ex.answer) if (i >= n) out.push(`${w}: нет слова ${i} (слов ${n})`);
      if (new Set(ex.answer).size !== ex.answer.length) out.push(`${w}: номера слов в ответе повторяются`);
    }
  });
}

function validateSurah(n: number, surahs: Record<number, SurahStudy>, quran: QuranData, where: string, out: string[]) {
  const study = surahs[n];
  if (!study) {
    out.push(`${where}: нет файла разбора суры ${n}`);
    return;
  }
  const verseCount = Object.keys(quran.verses).filter((k) => k.startsWith(`${n}:`)).length;
  if (study.ayat.length !== verseCount) out.push(`Сура ${n}: число аятов ${study.ayat.length}, в тексте ${verseCount}`);
  for (const ayah of study.ayat) {
    const key = `${n}:${ayah.a}`;
    const v = quran.verses[key];
    if (!v) {
      out.push(`Сура ${n}: аят ${key} не найден`);
      continue;
    }
    const tokens = quranTokens(v.ar).length;
    if (ayah.words.length !== tokens) out.push(`Сура ${n}: в аяте ${key} слов ${tokens}, в разборе ${ayah.words.length}`);
  }
}
