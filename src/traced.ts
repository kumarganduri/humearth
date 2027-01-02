// /traced: the page is prebuilt (src/answers/traced.ts) and works without this. It brings the styles and the visit count.
import './analytics';
import './base.css';
import './answers.css';
import './traced.css';
import { searchFromHash } from './answers/pure';

// A link to a number with a typing slip in it still opens the page at the top, not halfway down.
if (location.hash && !searchFromHash(location.hash) && !document.getElementById(location.hash.slice(1))) history.replaceState(null, '', location.pathname);
