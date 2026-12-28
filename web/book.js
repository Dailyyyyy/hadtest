// Hadaya's Book, read inside the studio: hand.js holds the book itself, and its pages are a page of their own in book/, made from the store's website by dev/book.py.
const $ = id => document.getElementById(id);
export function createBook({ still, hand, onClose, onBall, onQuote }) {
  const box = $('book'), frame = $('bookframe'), stage = $('stage'); let openedAt = 0, going = false, asked = false;
  const page = () => { const b = 8; return { x: box.offsetLeft - b, y: box.offsetTop - b, w: box.offsetWidth + 2 * b, h: box.offsetHeight + 2 * b }; }; // a rim of the cover shows around the pages
  frame.addEventListener('load', () => { if (!frame.getAttribute('src')) return; box.classList.add('ready'); if (asked) draw();
    try { frame.contentWindow.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !frame.contentDocument.querySelector('dialog[open]')) close(); }); } catch {} }); // some hosts keep the two pages apart
  // the book says when its 8 Ball is chosen, and gives a quote when it is asked for one
  addEventListener('message', e => { if (e.source !== frame.contentWindow || !e.data) return; if (e.data.book === 'ball' && !box.hidden && !going) onBall(); if (e.data.book === 'quote' && typeof e.data.he === 'string' && typeof e.data.en === 'string') onQuote({ he: e.data.he, en: e.data.en, source: (Array.isArray(e.data.source) ? e.data.source : []).map(s => s ? String(s) : '') }); });
  function open(item) { // names (the black book) or quotes (the red one)
    box.dataset.part = item.id; const to = 'book/index.html' + (item.id === 'names' ? '#names' : '#library');
    going = false; box.hidden = $('shade').hidden = false; openedAt = performance.now(); stage.classList.add('reading'); if (frame.getAttribute('src') !== to) frame.src = to;
    hand.book.open(item, page, () => box.classList.add('open')); $('bookclose').focus({ preventScroll: true });
  }
  function close() {
    if (box.hidden || going) return; going = true; $('shade').hidden = true; box.classList.remove('open'); try { frame.contentDocument.querySelectorAll('video').forEach(v => v.pause()); } catch {}
    hand.book.close(() => { box.hidden = true; going = false; stage.classList.remove('reading'); onClose(); });
  }
  const load = () => { if (!frame.getAttribute('src')) frame.src = 'book/index.html#library'; }; // the 8 Ball needs the book, open or not
  function draw() { load(); asked = !box.classList.contains('ready'); if (!asked) frame.contentWindow.postMessage({ book: 'draw' }, '*'); }
  $('bookclose').onclick = close; $('shade').onclick = () => { if (performance.now() - openedAt > 500) close(); }; // the studio around the book is a way back too
  return { open, close, load, draw, get isOpen() { return !box.hidden; } };
}
