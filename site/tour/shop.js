// The product panel beside the 3D view, and the markers on the pieces in the case.
import { SHOWCASES, STORE, asOf } from './products.js';
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
export { SHOWCASES };
export const spots = p => Array.isArray(p.at[0]) ? p.at : [p.at];
const photo = (p, i) => `shop/${p.store || p.id}-${i}.jpg`;

export function createShop({ onOpen, onPick, onClose }) {
  const panel = $('shop'), body = $('shopbody'), marks = $('marks'), tag = $('tag');
  let kase = null, item = null, dots = [];
  const show = (focusOn) => { body.scrollTop = 0; focusOn?.focus({ preventScroll: true }); };

  function list(focusId) {
    item = null; const c = SHOWCASES[kase]; body.textContent = '';
    const h = el('h2', { textContent: c.title, tabIndex: -1 }); body.append(h, el('p', { textContent: 'Choose a piece here, or tap it in the case.' })); let back = h;
    for (const g of c.groups) {
      const ul = el('ul'); body.append(el('h3', { textContent: g }), ul);
      for (const p of c.items.filter(p => p.group === g)) {
        const b = el('button', { type: 'button', className: 'row', onclick: () => pick(p), onpointerenter: () => hot(p), onpointerleave: () => hot(null) }, el('img', { src: photo(p, 1), alt: '', width: 72, height: 70 }), el('span', {}, el('b', { textContent: p.name }), el('small', { textContent: p.here })), el('span', { className: 'price', textContent: p.price ? '$' + p.price : '' }));
        b.dataset.id = p.id; if (p.id === focusId) back = b; ul.append(el('li', {}, b));
      }
    }
    paint(); show(back); if (back !== h) back.scrollIntoView({ block: 'center' }); onPick(null);
  }
  function pick(p) {
    item = p; body.textContent = '';
    const big = el('img', { className: 'big', src: photo(p, 1), alt: p.note ? 'The Domed Heart in a larger size' : p.name + ', photo 1', width: 555, height: 540 }), thumbs = el('div', { className: 'thumbs' });
    for (let i = 1; i <= p.photos; i++) { const b = el('button', { type: 'button', onclick: () => { big.src = photo(p, i); big.alt = `${p.name}, photo ${i}`; [...thumbs.children].forEach(t => t.setAttribute('aria-pressed', t === b)); } }, el('img', { src: photo(p, i), alt: `Photo ${i}`, width: 64, height: 62 })); b.setAttribute('aria-pressed', i === 1); thumbs.append(b); }
    const h = el('h2', { textContent: p.name, tabIndex: -1 });
    body.append(el('button', { type: 'button', className: 'back', textContent: 'All pieces in this case', onclick: () => list(p.id) }), h, ...(p.price ? [el('p', { className: 'amount', textContent: `$${p.price}` })] : []), big, ...(p.photos > 1 ? [thumbs] : []), el('p', { textContent: p.text }));
    if (p.here) body.append(el('p', {}, el('b', { textContent: 'In this case: ' }), p.here));
    body.append(el('a', { className: 'buy', href: STORE + (p.store || p.id), target: '_blank', rel: 'noopener', textContent: 'Choose options on hadayajewelry.com' }), el('p', { className: 'fine', textContent: p.note || `Store price in US dollars on ${asOf}. Your price depends on the options you choose.` }));
    paint(); show(h); onPick(p);
  }
  const paint = () => dots.forEach(d => { d.el.classList.toggle('on', d.item === item); d.el.classList.toggle('dim', !!item && d.item !== item); });
  const hot = p => dots.forEach(d => d.el.classList.toggle('hot', d.item === p)); // the piece pointed at, in the case or in the list
  function open(id) {
    kase = id; panel.hidden = false; marks.textContent = ''; dots = SHOWCASES[id].items.flatMap(p => spots(p).map(at => { const i = marks.appendChild(el('i')); i.dataset.id = p.id; i.classList.toggle('many', spots(p).length > 1); return { item: p, at, el: i }; })); onOpen(id); list();
  }
  function close() { if (!kase) return; const had = panel.contains(document.activeElement); kase = item = null; panel.hidden = true; marks.textContent = ''; dots = []; onClose(); if (had) $('view').focus({ preventScroll: true }); }
  $('shopclose').onclick = close;
  addEventListener('keydown', e => { if (e.key === 'Escape' && kase) { if (item) list(item.id); else close(); } });

  return {
    open, close, pick, hot, get kase() { return kase; }, get item() { return item; },
    // the piece nearest to a tap, in case-picture coordinates
    hit(u, v, ratio) { let b = null, B = .16; for (const p of SHOWCASES[kase].items) for (const at of spots(p)) { const e = Math.hypot(at[0] - u, (at[1] - v) * ratio); if (e < B) { B = e; b = p; } } return (SHOWCASES[kase].unlisted || []).some(q => Math.hypot(q[0] - u, (q[1] - v) * ratio) < B) ? null : b; },
    // move the markers with the camera; project returns stage pixels or null
    place(project) { for (const d of dots) { const p = project(d.at); d.el.hidden = !p; if (p) d.el.style.transform = `translate(${p[0]}px,${p[1]}px)`; } },
    tag(p, id) { tag.hidden = !p; if (p) { tag.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,0)`; tag.onclick = () => tag.dispatchEvent(new CustomEvent('visit', { bubbles: true, detail: id })); } },
  };
}
