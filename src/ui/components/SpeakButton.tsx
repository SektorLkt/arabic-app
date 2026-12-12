import { useApp } from '../state';
import { speak } from '../../lib/tts';
import { Icon } from './Icon';

/** Plays Arabic text with the device voice; renders nothing when there is no Arabic voice. */
export function SpeakButton({ text, label = 'Прослушать' }: { text: string; label?: string }) {
  const { tts, settings } = useApp();
  if (!tts) return null;
  return (
    <button type="button" class="icon-btn" data-testid="speak" aria-label={label} title={label}
      onClick={(e) => { e.stopPropagation(); speak(text, settings.ttsRate); }}>
      <Icon name="speaker" />
    </button>
  );
}
