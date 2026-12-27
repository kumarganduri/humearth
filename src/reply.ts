// The reply box on a claim's page: the messages are prebuilt (src/answers/reply.ts); this swaps them as the tone
// changes, never over the visitor's own words without asking, and wakes Copy and the phone's share sheet.
// Nothing here is sent, stored or put in the address.
import './reply.css';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export function startReply() {
  const box = document.getElementById('rp-text') as HTMLTextAreaElement | null;
  if (!box) return;
  const tones = [...document.querySelectorAll<HTMLInputElement>('.rp-tones input')];
  const ask = $('rp-ask'), done = $('rp-done'), say = $('rp-say'), share = $('rp-share');
  const picked = () => tones.find((t) => t.checked) ?? tones[0]!;
  /** The tone whose message was last put in the box, and that message: anything else there is the visitor's own. */
  let from = picked(), written = '';

  // Its height follows the text, so no message hides behind a scrollbar.
  const fit = () => { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 4}px`; };
  const write = () => {
    from = picked();
    box.value = from.dataset.text!;
    written = box.value;
    ask.hidden = true;
    done.textContent = '';
    fit();
  };
  for (const t of tones) t.addEventListener('change', () => {
    if (box.value !== written) { ask.hidden = false; say.textContent = 'You changed the message yourself, so Hum left your words alone. You can replace them with the button after the box.'; return; }
    write();
    say.textContent = 'The message has changed.';
  });
  box.addEventListener('input', () => { fit(); done.textContent = say.textContent = ''; if (box.value === written) ask.hidden = true; });
  $('rp-new').addEventListener('click', () => { write(); box.focus(); say.textContent = 'The message has changed.'; });
  $('rp-keep').addEventListener('click', () => { from.checked = true; ask.hidden = true; say.textContent = ''; box.focus(); });

  $('rp-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(box.value); done.textContent = 'Copied. Paste it in your chat.'; }
    catch { box.focus(); box.select(); done.textContent = 'Selected. Copy it from the box.'; }
  });
  // The link is in the message, so it goes as text only: a separate link would show twice.
  share.hidden = !navigator.share;
  share.addEventListener('click', async () => {
    try { await navigator.share({ text: box.value }); done.textContent = 'Shared.'; }
    catch (e) { if ((e as Error).name !== 'AbortError') done.textContent = 'Couldn’t share here. Copy it instead.'; }
  });

  box.rows = 3; // from here on its height follows the text
  write();
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; fit(); } });
}
