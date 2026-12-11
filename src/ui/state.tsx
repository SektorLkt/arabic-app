import { createContext } from 'preact';
import type { ComponentChildren } from 'preact';
import { useCallback, useContext, useEffect, useState } from 'preact/hooks';
import { DEFAULT_SETTINGS, getSettings, saveSettings, type Settings } from '../lib/repo';
import { initTts } from '../lib/tts';
import { recognitionAvailable } from '../lib/speech';

export interface AppState {
  settings: Settings;
  setSettings(s: Settings): Promise<void>;
  tts: boolean;
  recog: boolean;
  /** Bump `version` so screens reload data from storage. */
  refresh(): void;
  version: number;
}

export const AppContext = createContext<AppState>({
  settings: DEFAULT_SETTINGS, setSettings: async () => {}, tts: false, recog: false, refresh: () => {}, version: 0,
});

export const useApp = () => useContext(AppContext);

export function AppProvider({ children }: { children: ComponentChildren }) {
  const [settings, setState] = useState<Settings>(DEFAULT_SETTINGS);
  const [tts, setTts] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    getSettings().then(setState).catch(() => {});
    initTts().then(setTts);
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
    <AppContext.Provider value={{ settings, setSettings, tts, recog: recognitionAvailable(), refresh, version }}>
      {children}
    </AppContext.Provider>
  );
}
