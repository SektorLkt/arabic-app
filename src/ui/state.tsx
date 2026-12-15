import { createContext } from 'preact';
import type { ComponentChildren } from 'preact';
import { useCallback, useContext, useEffect, useRef, useState } from 'preact/hooks';
import { DEFAULT_SETTINGS, getSettings, saveSettings, type Settings } from '../lib/repo';
import { initTts } from '../lib/tts';
import { recognitionAvailable } from '../lib/speech';

export interface AppState {
  settings: Settings;
  setSettings(s: Settings): Promise<void>;
  tts: boolean;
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
  settings: DEFAULT_SETTINGS, setSettings: async () => {}, tts: false, ttsChecked: false, recheckTts: async () => false, recog: false, refresh: () => {}, version: 0,
});

export const useApp = () => useContext(AppContext);

export function AppProvider({ children }: { children: ComponentChildren }) {
  const [settings, setState] = useState<Settings>(DEFAULT_SETTINGS);
  const [tts, setTts] = useState(false);
  const [ttsChecked, setTtsChecked] = useState(false);
  const [version, setVersion] = useState(0);
  const hasVoice = useRef(false);
  const recheckTts = useCallback(async () => {
    const ok = await initTts();
    hasVoice.current = ok;
    setTts(ok);
    setTtsChecked(true);
    return ok;
  }, []);
  useEffect(() => {
    getSettings().then(setState).catch(() => {});
    void recheckTts();
    // Back from the phone's settings: the voice may have been installed meanwhile.
    const onShow = () => {
      if (document.visibilityState === 'visible' && !hasVoice.current) void recheckTts();
    };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, []);
  const setSettings = useCallback(async (s: Settings) => {
    setState(s);
    await saveSettings(s);
  }, []);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    document.documentElement.style.setProperty('--ar-scale', String(settings.fontScale));
  }, [settings.fontScale]);
  return (
    <AppContext.Provider value={{ settings, setSettings, tts, ttsChecked, recheckTts, recog: recognitionAvailable(), refresh, version }}>
      {children}
    </AppContext.Provider>
  );
}
