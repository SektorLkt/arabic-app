import { SurahView } from './SurahView';

/** Surah study step inside a lesson. */
export function SurahStep({ surah }: { surah: number }) {
  return <SurahView surah={surah} />;
}
