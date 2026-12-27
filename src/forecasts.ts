// /forecasts: the page is prebuilt (src/answers/forecasts.ts). This opens the sources of the card a link points at.
import './analytics';
import './base.css';
import './answers.css';
import './forecasts.css';
import { searchFromHash } from './answers/pure';

const open = () => { if (searchFromHash(location.hash)) return; const d = /^#[a-z0-9-]+$/.test(location.hash) ? document.getElementById(location.hash.slice(1))?.querySelector('details') : null; if (d) d.open = true; };
open();
addEventListener('hashchange', open);
