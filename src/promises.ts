// /promises: the page is prebuilt (src/answers/promises.ts). This adds "in 5 weeks" to each date, on the visitor's own day.
import './analytics';
import './base.css';
import './answers.css';
import './promises.css';
import { inWords } from './answers/pure';

const now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
for (const el of document.querySelectorAll<HTMLElement>('[data-due]')) el.textContent = `(${inWords(Math.round((Date.parse(`${el.dataset.due}T00:00:00Z`) - today) / 86_400_000))})`;
