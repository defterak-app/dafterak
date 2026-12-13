import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import App from './App';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  // عامل الخدمة بيشتغل بالشبكة الأول، فالتحديث بيوصل على طول.
  // ولو في نسخة جديدة جاهزة، بنعمل تحديث واحد بس عشان مانعملش لوب.
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => registration.update().catch(() => undefined))
      .catch(() => {
        /* الأوفلاين بيشتغل بعد أول تحميل ناجح */
      });
  });

  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
}
