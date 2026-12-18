import { createContext } from 'preact';
import type { ComponentChildren } from 'preact';
import { useCallback, useContext, useEffect, useRef, useState } from 'preact/hooks';
import { DEFAULT_SETTINGS, getSettings, saveSettings, type Settings } from '../lib/repo';
import { currentVoice, initTts, onVoicesChanged } from '../lib/tts';
import { recognitionAvailable } from '../lib/speech';

export interface AppState {
  settings: Settings;
  setSettings(s: Settings): Promise<void>;
  tts: boolean;
  /** Name of the voice that speaks now; '' without one. */
  ttsVoice: string;
  /** False until the first search for an Arabic voice has finished. */
  ttsChecked: boolean;
  /** Looks for an Arabic voice again (after the user installed one); resolves with the result. */
  recheckTts(): Promise<boolean>;
  recog: boolean;
  /** Bump `version` so screens reload data from storage. */
  refresh(): void;
  version: number;
}

export const AppContext = createContext<AppState>({
  settings: DEFAULT_SETTINGS, setSettings: async () => {}, tts: false, ttsVoice: '', ttsChecked: false, recheckTts: async () => false, recog: false, refresh: () => {}, version: 0,
});

export const useApp = () => useContext(AppContext);

export function AppProvider({ children }: { children: ComponentChildren }) {
  const [settings, setState] = useState<Settings>(DEFAULT_SETTINGS);
  const [tts, setTts] = useState(false);
  const [ttsVoice, setTtsVoice] = useState('');
  const [ttsChecked, setTtsChecked] = useState(false);
  const [version, setVersion] = useState(0);
  const hasVoice = useRef(false);
  const voiceUri = useRef('');
  /** Set once the user changes a setting, so the saved settings loading late cannot undo it. */
  const changed = useRef(false);
  const recheckTts = useCallback(async () => {
    const ok = await initTts(2000, voiceUri.current);
    hasVoice.current = ok;
    setTts(ok);
    setTtsVoice(currentVoice()?.name ?? '');
    setTtsChecked(true);
    return ok;
  }, []);
  useEffect(() => {
    getSettings().then((s) => { if (!changed.current) setState(s); }).catch(() => {});
    // Back from the phone's settings: the voice may have been installed meanwhile.
    const onShow = () => {
      if (document.visibilityState === 'visible' && !hasVoice.current) void recheckTts();
    };
    document.addEventListener('visibilitychange', onShow);
    // Some phones report their voices late, after the first search has given up.
    const off = onVoicesChanged(() => {
      if (!hasVoice.current) void recheckTts();
    });
    return () => {
      document.removeEventListener('visibilitychange', onShow);
      off();
    };
  }, []);
  // The first search, and a new one whenever the user picks another voice.
  useEffect(() => {
    voiceUri.current = settings.voiceURI;
    void recheckTts();
  }, [settings.voiceURI]);
  const setSettings = useCallback(async (s: Settings) => {
    changed.current = true;
    setState(s);
    await saveSettings(s);
  }, []);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    document.documentElement.style.setProperty('--ar-scale', String(settings.fontScale));
  }, [settings.fontScale]);
  return (
    <AppContext.Provider value={{ settings, setSettings, tts, ttsVoice, ttsChecked, recheckTts, recog: recognitionAvailable(), refresh, version }}>
      {children}
    </AppContext.Provider>
  );
}
