import { useState } from 'preact/hooks';
import { ArabicText } from '../components/ArabicText';
import { SpeakButton } from '../components/SpeakButton';
import { useApp } from '../state';
import { pronunciationScore, PRONUNCIATION_PASS, recognizeOnce, type RecognitionError } from '../../lib/speech';
import type { ExProps } from './types';
import { Icon } from '../components/Icon';

const ERR: Record<RecognitionError['code'], string> = {
  denied: 'Нет доступа к микрофону.',
  network: 'Для распознавания речи нужен интернет.',
  timeout: 'Не удалось расслышать.',
  unsupported: 'Распознавание речи недоступно.',
  nothing: 'Не удалось расслышать.',
};

export function Speak({ ex, done, onResult }: ExProps<'speak'>) {
  const { recog } = useApp();
  const [mode, setMode] = useState<'mic' | 'listening' | 'self'>(recog ? 'mic' : 'self');
  const [error, setError] = useState('');

  const listen = async () => {
    setMode('listening');
    try {
      const heard = await recognizeOnce();
      const ok = pronunciationScore(ex.ar, heard) >= PRONUNCIATION_PASS;
      onResult({ correct: ok, answer: ex.ar, note: heard[0] ? `Услышано: ${heard[0]}` : undefined, explain: `«${ex.ar}» — «${ex.ru}»` });
      setMode('mic');
    } catch (e) {
      setError(ERR[(e as RecognitionError).code] ?? ERR.nothing);
      setMode('self');
    }
  };

  return (
    <div>
      <p class="prompt">Произнесите вслух</p>
      <div class="row ar-big" style={{ justifyContent: 'center' }}>
        <ArabicText text={ex.ar} size={2.2} />
        <SpeakButton text={ex.ar} />
      </div>
      <p class="muted" style={{ textAlign: 'center' }}>{ex.ru}</p>
      {!done && mode !== 'self' && (
        <button type="button" class="btn" disabled={mode === 'listening'} onClick={listen}>
          {mode === 'listening' ? 'Слушаю…' : <><Icon name="mic" /> Сказать</>}
        </button>
      )}
      {!done && mode === 'self' && (
        <div class="stack">
          {error && <p class="small muted">{error}</p>}
          <p>Послушайте, повторите вслух и оцените себя.</p>
          <div class="row">
            <button type="button" class="btn secondary" onClick={() => onResult({ correct: false })}>Не получилось</button>
            <button type="button" class="btn" onClick={() => onResult({ correct: true })}>Получилось</button>
          </div>
        </div>
      )}
    </div>
  );
}
