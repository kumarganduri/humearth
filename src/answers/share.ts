// The Share button on answers and reveals: the phone's share sheet where there is one, else copy, else a
// selectable box. Text and URL come from data attributes written at build time.

/** What the button says back, in the page's language. */
const SAYS = { en: ['Shared', 'Copied. Paste it anywhere.', 'Selected. Copy it from here.', 'Text to share'], es: ['Compartido', 'Copiado. Pégalo donde quieras.', 'Seleccionado. Cópialo desde aquí.', 'Texto para compartir'] } as const;

export function bindShares(root: ParentNode = document) {
  const [shared, copied, selected, label] = SAYS[document.documentElement.lang === 'es' ? 'es' : 'en'];
  for (const box of root.querySelectorAll<HTMLElement>('.share[data-share-text]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    const done = box.querySelector<HTMLElement>('.share-done')!;
    box.querySelector('button')!.addEventListener('click', async () => {
      const text = box.dataset.shareText!, url = box.dataset.shareUrl!; // read now: a page may update them (Your year)
      try {
        // Where the phone can share a picture, send the answer's card; else text and link. With a picture the link goes
        // in the text: some apps keep only the picture and its caption, and drop a separate link.
        const image = box.dataset.shareImage;
        if (image && navigator.share && navigator.canShare) {
          const file = await fetch(image).then((r) => (r.ok ? r.blob() : null)).then((b) => (b ? new File([b], 'hum-answer.png', { type: 'image/png' }) : null)).catch(() => null);
          if (file && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: `${text} ${url}` }); done.textContent = shared; return; }
        }
        if (navigator.share) { await navigator.share({ text, url }); done.textContent = shared; return; }
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
      try {
        await navigator.clipboard.writeText(`${text} ${url}`);
        done.textContent = copied;
      } catch {
        let ta = box.querySelector('textarea');
        if (!ta) { ta = document.createElement('textarea'); ta.readOnly = true; ta.setAttribute('aria-label', label); box.append(ta); }
        ta.value = `${text} ${url}`;
        ta.focus(); ta.select();
        done.textContent = selected;
      }
    });
  }
}
