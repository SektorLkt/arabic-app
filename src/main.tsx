import { render } from 'preact';
import '@fontsource/noto-naskh-arabic/400.css';
import '@fontsource/noto-naskh-arabic/700.css';
import '@fontsource/amiri/400.css';
import './fonts.css';
import './styles.css';
import { App } from './app';
import { registerSW } from 'virtual:pwa-register';

render(<App />, document.getElementById('app')!);

const updateSW = registerSW({
  onNeedRefresh() {
    window.dispatchEvent(new CustomEvent('app-update', { detail: () => void updateSW(true) }));
  },
});
