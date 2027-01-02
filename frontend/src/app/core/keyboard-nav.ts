import { Router } from '@angular/router';

/**
 * Keyboard navigation for the whole app: arrows move the focus, Space/Enter confirm, Esc goes back.
 * In the game, Space and Esc belong to the game component (pause / back).
 */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])';
type Dir = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

function targets(): HTMLElement[] {
  const visible = (el: HTMLElement) => el.getClientRects().length > 0;
  const dialogs = document.querySelectorAll<HTMLElement>('.window');
  if (dialogs.length) {
    // a dialog: every control inside it
    return Array.from(dialogs[dialogs.length - 1].querySelectorAll<HTMLElement>(FOCUSABLE)).filter(visible);
  }
  // a page: only the marked items (MIDI, Import, top bar, song rows); the title bar and what is inside them are skipped
  const marked = document.querySelectorAll<HTMLElement>('[data-nav]');
  if (marked.length) return Array.from(marked).filter(visible);
  return Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(visible);
}

function move(dir: Dir): void {
  const list = targets();
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || !list.includes(cur)) { list[0]?.focus(); return; }
  // library: up from the first song goes to the Songsterr import button
  if (dir === 'ArrowUp' && cur.classList.contains('song-row') && cur === document.querySelector('.song-row')) {
    document.querySelector<HTMLElement>('.import-btn')?.focus();
    return;
  }
  const a = cur.getBoundingClientRect();
  const vertical = dir === 'ArrowUp' || dir === 'ArrowDown';
  const sign = dir === 'ArrowDown' || dir === 'ArrowRight' ? 1 : -1;
  let best: HTMLElement | undefined, score = Infinity;
  for (const el of list) {
    if (el === cur) continue;
    const b = el.getBoundingClientRect();
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const along = (vertical ? dy : dx) * sign;
    if (along <= 2) continue;
    const s = along + Math.abs(vertical ? dx : dy) * (vertical ? 0.3 : 3);
    if (s < score) { score = s; best = el; }
  }
  best?.focus();
  best?.scrollIntoView({ block: 'nearest' });
}

export function installKeyboardNav(router: Router): void {
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[data-learning]')) return;
    const el = e.target as HTMLElement;
    const type = (el as HTMLInputElement).type;
    const typing = el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'button', 'submit', 'file'].includes(type));
    const sideways = e.code === 'ArrowLeft' || e.code === 'ArrowRight';
    if (e.code.startsWith('Arrow')) {
      if (e.defaultPrevented || (sideways && (typing || type === 'range' || el.tagName === 'SELECT'))) return;
      e.preventDefault();
      move(e.code as Dir);
      return;
    }
    if (router.url.startsWith('/play/')) return;
    if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
      // buttons and fields already react natively; links don't react to Space, rows react to neither
      const custom = el.hasAttribute?.('tabindex') && !['BUTTON', 'INPUT', 'A'].includes(el.tagName);
      if (custom || (e.code === 'Space' && el.tagName === 'A')) { e.preventDefault(); el.click(); }
    } else if (e.code === 'Escape') {
      const close = Array.from(document.querySelectorAll<HTMLElement>('.window .close-x')).pop();
      if (close) close.click();
      else if (typing) el.blur();
      else if (router.url !== '/') void router.navigateByUrl('/');
    }
  });
}
