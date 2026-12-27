import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import LoginSuccessSplash from './components/auth/LoginSuccessSplash.jsx';
import './index.css';
import { registerServiceWorker } from './registerServiceWorker.js';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
    <LoginSuccessSplash />
  </React.StrictMode>
);

// Daftarkan Service Worker untuk Progressive Web App (PWA)
registerServiceWorker();
