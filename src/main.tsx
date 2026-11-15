import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './design-system/styles/index.css';
import { App } from './app/App';
import { startNavHistory } from './app/routing/navHistory';
import { motionOn } from './lib/countUp';

document.documentElement.dataset.motion = motionOn() ? 'on' : 'off';   // rule MO-03: the page fade and the count-up stand still for reduced motion and for automated browsers
startNavHistory();   // rule BK-01: the Back icon of a detail page follows the navigation history

// rule LD-01: until the icon font is loaded the icons are skeleton blocks (CSS `data-icons="wait"`, set by index.html); no ligature word ever shows
const ICON_FONT = 'Material Icons Outlined', iconsLoaded = () => [...document.fonts].some((f) => f.family.replace(/["']/g, '') === ICON_FONT && f.status === 'loaded');
const iconsReady = () => { if (iconsLoaded()) document.documentElement.dataset.icons = 'ready'; };
if (document.fonts) { void document.fonts.load(`16px "${ICON_FONT}"`).then(iconsReady, () => undefined); void document.fonts.ready.then(iconsReady); document.fonts.addEventListener?.('loadingdone', iconsReady); setTimeout(() => { if (document.documentElement.dataset.icons === 'wait') document.documentElement.dataset.icons = 'failed'; }, 20000); }
else document.documentElement.dataset.icons = 'ready';

const el = document.getElementById('root');
if (!el) throw new Error('#root missing');
createRoot(el).render(<StrictMode><App /></StrictMode>);
