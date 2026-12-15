import { lessonPreview } from '../src/lib/preview';
import type { Lesson, Word } from '../src/content/schema';

const words = new Map<string, Word>(
  [['a', 'كِتَابٌ'], ['b', 'بَيْتٌ'], ['c', 'قَلَمٌ'], ['d', 'بَابٌ'], ['e', 'وَلَدٌ']].map(([id, ar]) => [id, { id, ar, ru: id }]),
);
const lesson = (ids: string[], examples: string[] = []): Lesson => ({
  id: 'x.1', title: 'x', introduces: [], uses: [], words: ids, exercises: [],
  cards: [{ title: 't', body: 'b', examples: examples.map((ar) => ({ ar, ru: '' })) }],
});

test('preview: the lesson words first', () => {
  expect(lessonPreview(lesson(['a', 'b', 'c', 'd', 'e'], ['بَ']), words)).toEqual(['كِتَابٌ', 'بَيْتٌ', 'قَلَمٌ', 'بَابٌ']);
});

test('preview: without words, short examples from the cards', () => {
  expect(lessonPreview(lesson([], ['بَ', 'تَ', 'بَ', 'كَتَبَ', 'ثَ', 'نَ']), words)).toEqual(['بَ', 'تَ', 'كَتَبَ', 'ثَ']);
});

test('preview: long examples and phrases are skipped', () => {
  expect(lessonPreview(lesson([], ['مَدْرَسَةٌ', 'صَبَاحُ الْخَيْرِ']), words)).toEqual([]);
});
