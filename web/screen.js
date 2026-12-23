// The painting as a screen: the memorial video by default, and the Smart Sayings from a list beside the 3D view.
import { MAIN, SAYINGS } from './sayings.js';
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const ALL = [MAIN, ...SAYINGS];

export function createSayings({ onList, onItem }) {
  const panel = $('sayings'), screen = $('screen'), now = $('saynow');
  let item = null, isOpen = false, linkOnly = false;
  // Some hosts do not let a page show another site's player. The painting then stays, with a link to the video.
  addEventListener('securitypolicyviolation', e => { if (!linkOnly && /^(frame|child|default)-src/.test(e.effectiveDirective || e.violatedDirective) && /facebook|vimeo/.test(e.blockedURI)) { linkOnly = true; paint(); } });
  if (/(^|\.)(claude\.ai|claude\.com|claudeusercontent\.com)$/.test(location.hostname)) linkOnly = true;

  const buttons = ALL.map(s => { const b = el('button', { type: 'button', textContent: s.no || s.name, onclick: () => pick(s) }); b.setAttribute('aria-label', s.name + (s.note && `, ${s.note}`)); if (!s.no) b.className = 'wide'; return b; });
  $('saymain').append(buttons[0]); $('saygrid').append(...buttons.slice(1));
  const outside = () => ({ href: item.url, target: '_blank', rel: 'noopener' });

  function player() {
    if (item.file) { const v = el('video', { src: item.file, controls: true, playsInline: true, title: item.name }); v.play().catch(() => {}); return v; } // if refused, its own play button is there
    const w = Math.max(220, Math.round(screen.clientWidth || 560)), f = el('iframe', { title: `${item.name}, video`, allowFullscreen: true, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen' });
    f.src = item.site === 'Vimeo' ? `https://player.vimeo.com/video/${item.url.split('/').pop()}?autoplay=1` : `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(item.url)}&show_text=0&width=${w}&autoplay=1`; return f;
  }
  function paint() {
    const linked = !!item && !item.file && linkOnly;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', ALL[i] === item)); screen.textContent = ''; screen.hidden = !item; screen.classList.toggle('linked', linked);
    $('sayname').textContent = item ? item.name + (item.note && `, ${item.note}`) : 'Choose a video'; now.classList.toggle('on', !!item); $('saylink').textContent = '';
    if (!item) return;
    if (linked) screen.append(el('a', { className: 'watch', ...outside() }, el('span', {}, el('b', { textContent: item.name }), el('small', { textContent: `Watch on ${item.site}` }))));
    else { screen.append(player()); if (!item.file) $('saylink').append(el('a', { ...outside(), textContent: `Open on ${item.site}` })); }
  }
  function pick(s) { item = s; paint(); onItem(true); if (isOpen) buttons[ALL.indexOf(s)]?.scrollIntoView({ block: 'nearest' }); }
  const move = d => pick(ALL[(ALL.indexOf(item) + d + ALL.length) % ALL.length]);
  $('sayprev').onclick = () => move(-1); $('saynext').onclick = () => move(1);
  function open() { isOpen = true; panel.hidden = false; $('saybody').scrollTop = 0; onList(true); $('saytitle').focus({ preventScroll: true }); }
  function closeList() { if (!isOpen) return; isOpen = false; panel.hidden = true; onList(false); }
  function stop() { if (!item) return; item = null; paint(); onItem(false); }
  $('sayclose').onclick = closeList; paint();
  return {
    canPlay: s => !!s.file || !linkOnly, open, closeList, stop, pick, main: () => pick(MAIN), get isOpen() { return isOpen; }, get item() { return item; },
    // keep the screen on the painting: its top left and bottom right corners in stage pixels.
    // t below 1: its frame is still turning from upright, and the screen turns and fades in with it
    place(a, b, t = 1) { screen.style.transform = `translate(${a[0]}px,${a[1]}px)` + (t < 1 ? ` rotate(${(t - 1) * 90}deg)` : ''); screen.style.opacity = t; screen.style.width = b[0] - a[0] + 'px'; screen.style.height = b[1] - a[1] + 'px'; },
  };
}
