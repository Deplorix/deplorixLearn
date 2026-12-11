/// <reference types="vite-plugin-pwa/client" />
import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    registerSW({
      immediate: true,
      onOfflineReady() {
        window.dispatchEvent(new CustomEvent('dlx:pwa-offline-ready'));
      },
    });
  } else {
    // Unregister any stale dev service worker to prevent autoUpdate reload loops in development
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.forEach((registration) => {
        registration.unregister().catch(() => {});
      });
    }).catch(() => {});
  }
}

createRoot(document.getElementById('root')!).render(<App />);
