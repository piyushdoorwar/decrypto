import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/anek-latin/standard.css';
import '@fontsource-variable/anek-devanagari/index.css';
import './theme.css';
import './install.ts'; // listens from the start
import { App } from './App.tsx';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
