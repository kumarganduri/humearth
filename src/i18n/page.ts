// Hum in Spanish: /es, and /es/q/{slug} for each answer with a translation in data/i18n/es.json. Plain pages on purpose: the
// answer, what nobody knows, the sources with their own words. Everything else on Hum is a click away, in English, and says so.
import { esc, SITE } from '../answers/bits';
import { partsHtml } from '../answers/heads';
import { paragraphs } from '../answers/render';
import type { Answer, AnswersSource, Findable, Stamp } from '../answers/types';
import { nbsp, type Spanish, type Translated } from './check';

export const ES_PATH = '/es', esUrl = (slug: string) => `/es/q/${slug}`;
export const STAMP_ES: Record<Stamp, [icon: string, word: string]> = { YES: ['✓', 'SÍ'], NO: ['✕', 'NO'], PARTLY: ['◐', 'EN PARTE'], 'NOBODY KNOWS': ['?', 'NADIE LO SABE'] };
const KIND: Record<string, string> = { measured: 'Medido', estimate: 'Estimado', company_claim: 'Lo dice la empresa', forecast: 'Previsión', dataset: 'Conjunto de datos', rule: 'Norma o ley', report: 'Noticia o informe' };
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const dayEs = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${d} de ${MONTHS[m! - 1]} de ${y}`; };
const t_ = (s: string) => esc(nbsp(s));
const number = (v: number, dec: string) => { const [a, b] = String(v).split('.'); return `${a!.replace(/\B(?=(\d{3})+$)/g, '\u00a0')}${b ? dec + b : ''}`; };
const ISSUES = 'https://github.com/kumarganduri/humearth/issues/new';

export const NAV_ES = '<header class="nav"><a class="wordmark" href="/es" aria-label="Hum, inicio en español">Hum</a><nav aria-label="Principal" class="nav-links"><a class="navlink" href="/es">Respuestas</a><a class="navlink" href="/" hreflang="en" lang="en">English</a></nav></header>';
export const FOOTER_ES = `<footer class="foot"><nav aria-label="Más"><a href="/es">Hum en español</a><a href="/topics" hreflang="en">Todas las respuestas, en inglés</a><a href="/how-we-know" hreflang="en">Cómo lo sabemos, en inglés</a></nav><p>Hum es de código abierto. Ninguna empresa lo financia. Cada número tiene su fuente, con la fecha en que se comprobó la cita.</p></footer>`;
/** Said on every Spanish page: who translated it, and that nobody has read it over yet. */
export const TRANSLATED = `<p class="muted es-note">Traducido del inglés por Claude, un asistente de IA. Los números se comparan uno a uno con el original, pero ninguna persona hispanohablante ha revisado todavía el texto. ¿Ves un error? <a href="${ISSUES}" rel="noopener noreferrer">Díselo a Hum</a>.</p>`;

export function esAnswerBody(a: Answer, t: Translated, src: AnswersSource, stale: boolean): string {
  const s = a.stamp && STAMP_ES[a.stamp];
  return `<article class="answer">
<p class="crumb"><a href="/es">Hum en español</a></p>
<h1 id="answer-h">${t_(t.q)}</h1>
${t.heard ? `<p class="claimline">Lo que se dice: ${t_(t.heard)}</p>` : ''}
${s ? `<div class="verdict-row"><span class="stamp"><span aria-hidden="true">${s[0]}</span> ${s[1]} <span class="who">El veredicto de Hum</span></span></div>` : ''}
<p class="short"><span class="k">En pocas palabras</span>${t_(t.plain)}</p>
<div class="full"><p class="k">Con más detalle</p>${partsHtml(t.answer, t.heads, paragraphs, nbsp)}</div>
<p class="world"><span class="k">El panorama</span>${t_(t.world)}</p>
${a.points ? `<section aria-label="${t_(t.points!.title)}"><h2>${t_(t.points!.title)}</h2><dl class="gloss">${a.points.items.map((p, i) => `<div><dt>${t_(t.points!.items[i]![0])}</dt><dd><p><span class="num">${esc(number(p.value, t.dec))}</span> ${t_(t.points!.unit)}. ${t_(t.points!.items[i]![1].replace(/^./, (c) => c.toUpperCase()))}.</p></dd></div>`).join('')}</dl></section>` : ''}
${t.why ? `<h2>${a.stamp === 'NO' || a.stamp === 'PARTLY' ? 'Por qué la frase engaña' : 'Detrás de la respuesta'}</h2><p>${t_(t.why)}</p>` : ''}
<h2>Lo que nadie sabe todavía</h2><ul class="plain">${t.dontknow.map((d) => `<li>${t_(d)}</li>`).join('')}</ul>
<div class="folds"><details><summary>Fuentes (${a.cites.length})</summary><div><p class="muted">Las citas están en el idioma en que se publicaron. La descripción de cada fuente está en inglés.</p><ul class="sources">${a.cites.map((k) => { const x = src.sources[k]!; return `<li><a href="${esc(x.url)}" rel="noopener noreferrer">${esc(x.publisher)}</a> <span class="prov">${KIND[x.kind]}</span><blockquote>“${esc(x.quote)}”</blockquote><span class="checked">Cita comprobada en su página el ${dayEs(x.retrieved)}</span></li>`; }).join('')}</ul></div></details></div>
${stale ? `<p class="corrected">La versión en inglés cambió después de esta traducción. Los números son los mismos, pero conviene leer <a href="/q/${a.slug}" hreflang="en">la página en inglés</a>.</p>` : ''}
<p><a class="all-topic" href="/q/${a.slug}" hreflang="en">Leer en inglés, con las cuentas de Hum</a></p>
${TRANSLATED}
<section aria-labelledby="send-h"><h2 id="send-h">Comparte esta respuesta</h2><div class="share" data-share-text="${t_(`${t.q} ${s ? `${s[1]}. ` : ''}${t.result}.`)}" data-share-url="${SITE}${esUrl(a.slug)}"><button type="button" class="btn solid">Compartir</button> <span class="share-done muted" aria-live="polite"></span></div></section>
</article>`;
}
export function esHomeBody(src: AnswersSource, es: Spanish): string {
  const by = new Map(src.answers.map((a) => [a.slug, a])), list = Object.entries(es.answers);
  return `<section class="topic"><h1>¿Te han dicho algo sobre la electricidad o el agua de la IA?</h1>
<p class="lede">Hum lo comprueba y muestra de dónde sale cada número. Ninguna empresa lo financia.</p>
<ul class="rows">${list.map(([slug, t]) => { const s = by.get(slug)!.stamp; return `<li><a href="${esUrl(slug)}"><span>${t_(t.q)}</span>${s ? `<span class="s"><span aria-hidden="true">${STAMP_ES[s][0]}</span> ${STAMP_ES[s][1]}</span>` : '<span></span>'}<span class="sub">${t_(t.result)}</span></a></li>`; }).join('')}</ul>
<p><a class="all-topic" href="/es/cerca">¿Planean un centro de datos cerca de ti? Ocho preguntas para la reunión</a></p>
<p>Son las primeras ${list.length} respuestas en español. <a href="/topics" hreflang="en">Las ${src.answers.length} respuestas de Hum están en inglés</a>: el traductor de tu navegador puede ayudarte con ellas.</p>
${TRANSLATED}</section>`;
}

/** /es/cerca: for somebody who has just heard that one is planned nearby. The questions are /planned's, in Spanish. */
export const ES_NEAR = '/es/cerca';
export const QUESTIONS_ES = [
  '¿Cuánta electricidad esperan usar en un año, no solo a plena potencia?',
  '¿De dónde vendrá esa electricidad? ¿Hace falta una central nueva, y dónde?',
  '¿Quién paga las líneas eléctricas y las subestaciones nuevas? ¿Y quién paga si el proyecto se reduce o se va?',
  '¿De dónde saldrá el agua para la refrigeración? ¿Cuánta usarán el día más caluroso?',
  '¿Cuál es el límite de ruido de noche, en la casa más cercana? ¿Quién lo comprueba?',
  '¿Cada cuánto probarán los generadores de emergencia, y a qué hora? ¿Qué combustible queman?',
  '¿Cuántos empleos permanentes habrá, y cuántos impuestos locales pagarán? ¿Está por escrito?',
  '¿Publicarán cada año cuánta electricidad y agua usan, para que cualquiera pueda comprobarlo?',
];
const KNOWN_ES = ['drinking-water', 'data-centre-noise', 'jobs', 'home-values'], PLACES_ES: [slug: string, name: string][] = [['queretaro', 'Querétaro'], ['chile', 'Santiago de Chile'], ['spain', 'España']];
export function esNearBody(es: Spanish): string {
  const q = `Preguntas para la reunión sobre el centro de datos:\n${QUESTIONS_ES.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n`;
  return `<article class="answer">
<p class="crumb"><a href="/es">Hum en español</a></p>
<h1>¿Planean un centro de datos cerca de ti?</h1>
<p class="short">Estas son las preguntas que conviene llevar a la reunión, y lo que se sabe de quienes ya viven cerca de uno.</p>
<h2 id="preguntas">Ocho preguntas para la reunión</h2>
<ol class="plain">${QUESTIONS_ES.map((x) => `<li>${t_(x)}</li>`).join('')}</ol>
<div class="share" data-share-text="${t_(q)}" data-share-url="${SITE}${ES_NEAR}"><button type="button" class="btn solid">Comparte las preguntas</button> <span class="share-done muted" aria-live="polite"></span></div>
<h2 class="no-print">¿Es en uno de estos lugares?</h2>
<p class="more-links no-print">${PLACES_ES.filter(([s]) => es.answers[s]).map(([s, n]) => `<a href="${esUrl(s)}">${n}</a>`).join(' · ')}</p>
<h2>Lo que se sabe de quienes viven cerca de uno</h2>
<p>Viene de centros de datos que ya funcionan o se están construyendo. El tuyo puede ser distinto.</p>
<dl class="gloss">${KNOWN_ES.filter((s) => es.answers[s]).map((s) => `<div><dt><a href="${esUrl(s)}">${t_(es.answers[s]!.q)}</a></dt><dd><p>${t_(es.answers[s]!.plain)}</p></dd></div>`).join('')}</dl>
<h2>Lo que el tamaño no dice</h2>
<p>Las noticias dan el tamaño en megavatios (MW) o gigavatios (GW). Es lo máximo que puede usar en un momento, no lo que gastará en un año.</p>
<ul class="plain"><li><b>Cuánta electricidad usará de verdad.</b> Depende de cuántas horas funcione, y con cuánta carga.</li><li><b>Cuánta agua usará.</b> Depende de cómo se enfríe, del clima y de si se cuenta el agua que recibe o la que no devuelve.</li><li><b>Quién paga la red que necesita.</b> Depende de las reglas del lugar y de su acuerdo con la empresa eléctrica.</li></ul>
<p><a class="all-topic" href="/planned" hreflang="en">Calcula a cuántos hogares equivale su tamaño, en inglés</a></p>
${TRANSLATED}</article>`;
}

/** What people who search in Spanish type, beside the words of the question and the claim. */
const KEYS_ES: Record<string, string> = {
  'one-question': 'consumo consume energía luz ia inteligencia artificial pregunta', 'should-i-stop': 'contamina medio ambiente planeta ecológico mal', jobs: 'trabajo trabajos puestos empleo', 'home-values': 'valor precio vivienda viviendas propiedad casas',
  bills: 'factura recibo cuenta boleta tarifa precio subir sube cara', blackouts: 'apagón cortes luz corte', 'data-centre-noise': 'ruidos sonido', flight: 'avión volar', 'pictures-and-video': 'imágenes videos vídeo foto fotos', queretaro: 'méxico sequía', chile: 'quilicura cerrillos', 'power-mix': 'renovable fuente fuentes',
  'world-share': 'consumo total mundial', 'what-can-i-do': 'consejos ahorrar reducir', 'bottle-of-water': 'bebe toma litros', 'drinking-water': 'gastan consumen', 'water-pollution': 'contaminación pozos', 'air-pollution': 'contaminan salud humo',
  'by-2030': 'previsión futuro consumo crecimiento', bitcoin: 'criptomonedas minería cripto', pauses: 'moratoria moratorias pausa prohibición prohibidos prohibir ciudades municipios', 'biggest-share': 'irlanda singapur malasia islandia país países mayor ranking clasificación', 'new-mexico': 'nuevo méxico albuquerque santa fe las cruces pausa moratoria proyecto júpiter', 'golf-courses': 'césped riego regar', 'big-tech-electricity': 'consumo empresas tecnológicas grandes',
};
/** The Spanish answers, as the front door's search finds them. */
export const esFindables = (es: Spanish): Findable[] => Object.entries(es.answers).map(([slug, t]) => ({ href: esUrl(slug), q: nbsp(t.q), sub: nbsp(t.result), keys: `${t.heard ?? ''} ${KEYS_ES[slug] ?? ''}`.replace(/[;“”]/g, ' ').trim(), lang: 'es' }));
