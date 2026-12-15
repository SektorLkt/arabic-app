import { useState } from 'preact/hooks';
import { useApp } from '../state';

/** How to install an Arabic voice on Android, with a button to look for it again. */
export function VoiceHelp({ onHide }: { onHide?: () => void }) {
  const { recheckTts } = useApp();
  const [checking, setChecking] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const check = async () => {
    setChecking(true);
    const ok = await recheckTts();
    setChecking(false);
    setNotFound(!ok);
  };
  return (
    <div class="voice-help">
      <ol class="voice-steps">
        <li>Откройте настройки телефона и найдите поиском «Синтез речи» (на Samsung — «Преобразование текста в речь»).</li>
        <li>Выберите модуль Google. Если его нет, установите из Play Маркета «Speech Services by Google».</li>
        <li>Нажмите на шестерёнку рядом с ним → «Установить голосовые данные» → «Арабский».</li>
        <li>Вернитесь сюда и нажмите «Проверить снова».</li>
      </ol>
      {notFound && <p class="small voice-missing" role="status">Пока не найден. Закройте приложение полностью и откройте снова.</p>}
      <div class="voice-actions">
        <button type="button" class="btn secondary" disabled={checking} onClick={check}>Проверить снова</button>
        {onHide && <button type="button" class="btn ghost" onClick={onHide}>Скрыть</button>}
      </div>
    </div>
  );
}
