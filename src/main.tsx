import { render } from 'preact';
import '@fontsource/noto-naskh-arabic/400.css';
import '@fontsource/noto-naskh-arabic/700.css';
import '@fontsource/amiri/400.css';
import './styles.css';
import { App } from './app';

render(<App />, document.getElementById('app')!);
