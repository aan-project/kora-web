import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import '../../design-system/styles/index.css';
import { PrefsProvider } from '../../app/providers/PrefsProvider.tsx';
import { AdaptersDemo } from './AdaptersDemo.tsx';

const el = document.getElementById('root');
if (!el) throw new Error('#root missing');
createRoot(el).render(<StrictMode><PrefsProvider><HashRouter><AdaptersDemo /></HashRouter></PrefsProvider></StrictMode>);
