import { createRoot } from 'react-dom/client'; import './ui/style.css'; import { App } from './ui/App';
const done = () => { const s = document.getElementById('splash'); if (s) { s.style.opacity = '0'; setTimeout(() => s.remove(), 350); } };
createRoot(document.getElementById('root')!).render(<App onReady={done} />);
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && import.meta.env.PROD && !(window as any).TJNative) addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(r => r.active?.postMessage('heal')).catch(() => { /* дар ҳостинги бе HTTPS кор намекунад */ }); });
