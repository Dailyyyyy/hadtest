// The Smart Sayings: a list beside the 3D view, and the painting as the screen they play on.
import { SAYINGS } from './sayings.js';
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

export function createSayings({ onOpen, onClose }) {
  const panel = $('sayings'), screen = $('screen'), now = $('saynow'), grid = $('saygrid');
  let item = null, isOpen = false, linkOnly = false;
  // Some hosts do not let a page show another site's player. The painting then stays, with a link to the video.
  const blocked = () => { if (linkOnly) return; linkOnly = true; if (item) paint(); };
  addEventListener('securitypolicyviolation', e => { if (/^(frame|child|default)-src/.test(e.effectiveDirective || e.violatedDirective) && /facebook/.test(e.blockedURI)) blocked(); });
  if (/(^|\.)(claude\.ai|claude\.com|claudeusercontent\.com)$/.test(location.hostname)) linkOnly = true;

  const buttons = SAYINGS.map(s => { const b = el('button', { type: 'button', textContent: s.no || s.name, onclick: () => pick(s) }); b.setAttribute('aria-label', s.name + (s.note && `, ${s.note}`)); if (!s.no) b.className = 'wide'; return b; });
  grid.append(...buttons);
  const link = (cls, text) => el('a', { className: cls, href: item.url, target: '_blank', rel: 'noopener', textContent: text });

  function paint() {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', SAYINGS[i] === item)); screen.textContent = ''; $('sayname').textContent = item ? item.name + (item.note && `, ${item.note}`) : 'Choose a saying'; now.classList.toggle('on', !!item); $('saylink').textContent = '';
    if (!item) { screen.hidden = true; return; }
    screen.hidden = false; screen.classList.toggle('linked', linkOnly);
    if (linkOnly) { const a = link('watch', `Watch on Facebook`); a.setAttribute('aria-label', `Watch ${item.name} on Facebook`); screen.append(a); return; }
    const w = Math.max(220, Math.round(screen.clientWidth || 560)), f = el('iframe', { title: `${item.name}, video`, allowFullscreen: true, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen' });
    f.src = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(item.url)}&show_text=0&width=${w}&autoplay=1`; screen.append(f); $('saylink').append(link('', 'Open on Facebook'));
  }
  function pick(s) { item = s; paint(); buttons[SAYINGS.indexOf(s)].scrollIntoView({ block: 'nearest' }); }
  const move = d => pick(SAYINGS[(SAYINGS.indexOf(item) + d + SAYINGS.length) % SAYINGS.length]);
  $('sayprev').onclick = () => move(-1); $('saynext').onclick = () => move(1);
  function open() { isOpen = true; item = null; panel.hidden = false; paint(); $('saybody').scrollTop = 0; onOpen(); $('saytitle').focus({ preventScroll: true }); }
  function close() { if (!isOpen) return; isOpen = false; item = null; paint(); panel.hidden = true; onClose(); }
  $('sayclose').onclick = close;
  return {
    open, close, pick, first: () => item || pick(SAYINGS[0]), get isOpen() { return isOpen; }, get item() { return item; },
    // keep the screen on the painting: its top left and bottom right corners in stage pixels
    place(a, b) { screen.style.transform = `translate(${a[0]}px,${a[1]}px)`; screen.style.width = b[0] - a[0] + 'px'; screen.style.height = b[1] - a[1] + 'px'; },
  };
}
