import { quran, surahs } from '../../content/index';
import { BASMALA, quranTokens } from '../../lib/arabic';
import { ArabicText } from '../components/ArabicText';
import { RichText } from '../components/RichText';
import { Translation } from '../components/Translation';

/** A surah word by word: verse text, glosses aligned to tokens, notes, translation of meanings. No voice. */
export function SurahView({ surah }: { surah: number }) {
  const study = surahs[surah];
  if (!study) return <p class="muted">Разбор суры {surah} пока не добавлен.</p>;
  return (
    <div>
      <div class="card" style={{ textAlign: 'center' }}>
        <ArabicText text={study.nameAr} size={2} quran block />
        <p class="prompt" style={{ margin: 0 }}>Сура {surah}. {study.nameRu}</p>
      </div>
      <RichText text={study.intro} />
      {surah !== 1 && surah !== 9 && (
        <div data-testid="basmala" style={{ textAlign: 'center' }}>
          <ArabicText text={BASMALA} size={1.7} quran block />
        </div>
      )}
      {study.ayat.map((ayah) => {
        const verse = quran.verses[`${surah}:${ayah.a}`];
        if (!verse) return null;
        const tokens = quranTokens(verse.ar);
        return (
          <section class="quran-ayah" data-testid="ayah">
            <div class="row" style={{ alignItems: 'flex-start' }}>
              <span class="ayah-num">{ayah.a}</span>
              <ArabicText text={verse.ar} size={1.9} quran block class="grow" />
            </div>
            <div class="wbw">
              {tokens.map((t, i) => (
                <span class="wbw-item">
                  <ArabicText text={t} size={1.35} quran />
                  <span class="ru">{ayah.words[i]?.ru ?? ''}</span>
                  {ayah.words[i]?.form && <span class="form">{ayah.words[i].form}</span>}
                </span>
              ))}
            </div>
            {ayah.notes && <div class="small"><RichText text={ayah.notes} /></div>}
            <Translation text={verse.ru} />
          </section>
        );
      })}
      <p class="small muted">
        Текст: {quran.source.text}. Перевод смыслов: {quran.source.translation}.
      </p>
    </div>
  );
}
