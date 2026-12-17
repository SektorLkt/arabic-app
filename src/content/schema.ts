import { z } from 'zod';

export const TrackSchema = z.enum(['reading', 'main', 'quran', 'tajwid']);
export const QuranRefSchema = z.object({ s: z.number().int(), a: z.number().int(), w: z.number().int().min(0) });
export const WordSchema = z.object({
  id: z.string().min(1),
  ar: z.string().min(1),
  ru: z.string().min(1),
  root: z.string().optional(),
  note: z.string().optional(),
  example: QuranRefSchema.optional(),
});
/** "surah:ayah" — an Arabic example cut verbatim from this verse (tajwid track). */
export const VerseKeySchema = z.string().regex(/^\d+:\d+$/);
export const ExplainCardSchema = z.object({
  title: z.string(),
  body: z.string(),
  examples: z.array(z.object({ ar: z.string(), ru: z.string(), ref: VerseKeySchema.optional(), uthmani: z.boolean().optional() })).optional(),
});

const ChoiceSchema = z.object({
  kind: z.literal('choice'),
  prompt: z.string(),
  ar: z.string().optional(),
  audio: z.string().optional(),
  options: z.array(z.string()).min(2),
  answer: z.number().int(),
  explain: z.string(),
  hint: z.string().optional(),
  /** Verse the Arabic text is cut from, verbatim (tajwid track); `uthmani` compares with the Uthmani script. */
  ref: VerseKeySchema.optional(),
  uthmani: z.boolean().optional(),
  /** Seconds to answer (reading and tajwid tracks); time out counts as wrong. */
  timeLimit: z.number().int().positive().optional(),
});
const TilesSchema = z.object({
  kind: z.literal('tiles'),
  prompt: z.string(),
  answer: z.array(z.string()).min(1),
  distractors: z.array(z.string()),
  explain: z.string(),
});
const TypedSchema = z.object({
  kind: z.literal('typed'),
  prompt: z.string(),
  accept: z.array(z.string()).min(1),
  harakat: z.boolean(),
  explain: z.string(),
});
const MatchSchema = z.object({ kind: z.literal('match'), pairs: z.array(z.tuple([z.string(), z.string()])).min(2) });
const SpeakSchema = z.object({ kind: z.literal('speak'), ar: z.string(), ru: z.string() });
const WriteSchema = z.object({ kind: z.literal('write'), ar: z.string(), ru: z.string() });
const PassageSchema = z.object({
  kind: z.literal('passage'),
  title: z.string().optional(),
  lines: z.array(z.object({ speaker: z.string().optional(), ar: z.string(), ru: z.string() })).min(1),
  questions: z
    .array(z.object({ prompt: z.string(), options: z.array(z.string()).min(2), answer: z.number().int(), explain: z.string() }))
    .min(1),
});

/** «Нажмите все слова, где…» (tajwid): `answer` holds 0-based indexes into quranTokens(ar). */
const SpotSchema = z.object({
  kind: z.literal('spot'),
  prompt: z.string(),
  ar: z.string(),
  ref: VerseKeySchema,
  uthmani: z.boolean().optional(),
  answer: z.array(z.number().int().min(0)).min(1),
  explain: z.string(),
});

export const ExerciseSchema = z.discriminatedUnion('kind', [
  ChoiceSchema, TilesSchema, TypedSchema, MatchSchema, SpeakSchema, WriteSchema, PassageSchema, SpotSchema,
]);

export const LessonSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  introduces: z.array(z.string()),
  uses: z.array(z.string()),
  cards: z.array(ExplainCardSchema),
  words: z.array(z.string()),
  exercises: z.array(ExerciseSchema),
  surah: z.number().int().optional(),
  noHarakat: z.boolean().optional(),
});

export const SectionSchema = z.object({
  id: z.string().min(1),
  track: TrackSchema,
  order: z.number(),
  title: z.string(),
  description: z.string(),
  vocab: z.array(WordSchema),
  lessons: z.array(LessonSchema),
  testSize: z.number().int().positive().optional(),
});

export const SurahStudySchema = z.object({
  surah: z.number().int(),
  nameAr: z.string(),
  nameRu: z.string(),
  intro: z.string(),
  ayat: z.array(
    z.object({
      a: z.number().int(),
      words: z.array(z.object({ ru: z.string(), form: z.string().optional() })),
      notes: z.string().optional(),
    }),
  ),
});

export const QuranDataSchema = z.object({
  source: z.object({ text: z.string(), translation: z.string(), note: z.string() }),
  verses: z.record(z.string(), z.object({ ar: z.string(), ru: z.string(), uth: z.string().optional() })),
});

export type Track = z.infer<typeof TrackSchema>;
export type QuranRef = z.infer<typeof QuranRefSchema>;
export type Word = z.infer<typeof WordSchema>;
export type ExplainCard = z.infer<typeof ExplainCardSchema>;
export type Exercise = z.infer<typeof ExerciseSchema>;
export type ChoiceEx = z.infer<typeof ChoiceSchema>;
export type SpotEx = z.infer<typeof SpotSchema>;
export type Lesson = z.infer<typeof LessonSchema>;
export type Section = z.infer<typeof SectionSchema>;
export interface Course { sections: Section[] }
export type SurahStudy = z.infer<typeof SurahStudySchema>;
export type QuranData = z.infer<typeof QuranDataSchema>;

export const TRACK_ORDER: Track[] = ['reading', 'main', 'quran', 'tajwid'];
