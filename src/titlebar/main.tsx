import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import TitlebarApp from './TitlebarApp';
import './titlebar.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TitlebarApp />
  </StrictMode>,
);
