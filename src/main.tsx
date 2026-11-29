import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { getDb, initDatabase } from './data';
import { initI18n, initialLanguage } from './i18n';
import { initBilling } from './services/billing';
import { initNative } from './services/native';
import { initReminderTaps } from './services/reminders';
import { applyTheme } from './ui/theme';
import './index.css';

async function start() {
  let language = initialLanguage();
  try {
    const settings = await initDatabase(getDb(), navigator.language || 'en', language);
    language = settings.language;
    applyTheme(settings.theme);
  } catch (error) {
    // Storage blocked (private mode, WebView policy): the app still opens; nothing is saved.
    console.error('Local storage is unavailable', error);
  }
  initI18n(language);
  void initBilling(); // never blocks start-up; works offline with the cached Pro status

  const root = document.getElementById('root');
  if (!root) throw new Error('Root element #root is missing');
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  void initNative(); // Android: back button, system bars, hide the splash screen
  void initReminderTaps((route) => {
    window.location.hash = `#${route}`;
  });
}

void start();
