import { useEffect, useState } from 'preact/hooks';
import { currentVoice, listVoices, onVoicesChanged, speak, type VoiceInfo } from '../../lib/tts';
import { useApp } from '../state';

const TEST_WORD = 'مَرْحَبًا';

function Items({ voices, label }: { voices: VoiceInfo[]; label?: string }) {
  return (
    <ul class="voice-items" aria-label={label}>
      {voices.map((v) => <li key={v.uri}>{v.name} <span class="muted">· {v.lang || 'язык не указан'}</span></li>)}
    </ul>
  );
}

/** The voices the browser reports, a choice of voice and a test phrase: shows the user why there is no sound. */
export function VoiceList() {
  const { settings, setSettings, tts } = useApp();
  const [voices, setVoices] = useState(listVoices);
  useEffect(() => onVoicesChanged(() => setVoices(listVoices())), []);

  if (voices === null) return <p class="small voice-note">Этот браузер не умеет озвучивать текст. Откройте приложение в Chrome.</p>;
  if (voices.length === 0) {
    return (
      <p class="small voice-note">
        Браузер не сообщил ни одного голоса. Если голос уже установлен, закройте приложение полностью и откройте снова.
      </p>
    );
  }
  const arabic = voices.filter((v) => v.arabic);
  const others = voices.filter((v) => !v.arabic);
  const saved = settings.voiceURI;
  const savedFound = !saved || voices.some((v) => v.uri === saved);
  const current = tts ? currentVoice() : null;
  return (
    <div class="voice-list">
      <p class="small voice-list-title">Голоса на этом устройстве</p>
      {arabic.length > 0 ? <Items voices={arabic} label="Арабские голоса" /> : <p class="small">Арабских голосов среди них нет.</p>}
      {others.length > 0 && (
        <details class="small voice-others">
          <summary>Другие голоса: {others.length}</summary>
          <Items voices={others} />
        </details>
      )}
      <label class="field">
        <span>Голос для озвучки</span>
        <select class="input" aria-label="Голос для озвучки" value={savedFound ? saved : ''}
          onChange={(e) => void setSettings({ ...settings, voiceURI: (e.target as HTMLSelectElement).value })}>
          <option value="">Авто — лучший арабский</option>
          {arabic.map((v) => <option key={v.uri} value={v.uri}>{v.name}</option>)}
          {others.length > 0 && (
            <optgroup label="Другие языки">
              {others.map((v) => <option key={v.uri} value={v.uri}>{v.name} ({v.lang || '?'})</option>)}
            </optgroup>
          )}
        </select>
      </label>
      {!savedFound && <p class="small" role="status">Выбранный голос больше не найден — голос выбирается автоматически.</p>}
      {current && <p class="small">Сейчас говорит: {current.name}</p>}
      {tts && <button type="button" class="btn secondary" onClick={() => speak(TEST_WORD, settings.ttsRate)}>Проверить голос</button>}
    </div>
  );
}
