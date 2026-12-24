// Hadaya's Book, open over the studio. The book itself is a page of its own in book/, made from the store's website by dev/book.py.
const $ = id => document.getElementById(id);
export function createBook({ still, onClose }) {
  const box = $('book'), frame = $('bookframe'); let from = null, timer = 0, openedAt = 0;
  // where the closed book is on the rack, as a transform of the open one
  const rack = () => { if (!from) return 'scale(.2)'; const W = box.offsetWidth, H = box.offsetHeight; return `translate(${from[0] - box.offsetLeft}px,${from[1] - box.offsetTop}px) scale(${(from[2] - from[0]) / W},${(from[3] - from[1]) / H})`; };
  const move = (a, b) => still ? null : box.animate([{ transform: a, borderRadius: '2px' }, { transform: b }], { duration: 620, easing: 'cubic-bezier(.3,.7,.2,1)' });
  frame.addEventListener('load', () => { if (!frame.getAttribute('src')) return; box.classList.add('ready');
    try { frame.contentWindow.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !frame.contentDocument.querySelector('dialog[open]')) close(); }); } catch {} }); // some hosts keep the two pages apart
  function open(rect, part) { // part: names (the black book) or quotes (the red one)
    box.dataset.part = part; const page = 'book/index.html' + (part === 'names' ? '#names' : '#library');
    clearTimeout(timer); from = rect; box.hidden = $('shade').hidden = false; openedAt = performance.now(); $('stage').classList.add('reading'); if (frame.getAttribute('src') !== page) frame.src = page;
    move(rack(), 'none'); $('bookclose').focus({ preventScroll: true });
  }
  function close() {
    if (box.hidden || box.classList.contains('going')) return; box.classList.add('going'); $('shade').hidden = true; try { frame.contentDocument.querySelectorAll('video').forEach(v => v.pause()); } catch {}
    const done = () => { box.hidden = true; box.classList.remove('going'); $('stage').classList.remove('reading'); onClose(); };
    if (still) return done(); move('none', rack()); timer = setTimeout(done, 560);
  }
  $('bookclose').onclick = close; $('shade').onclick = () => { if (performance.now() - openedAt > 500) close(); }; // the studio around the book is a way back too
  return { open, close, get isOpen() { return !box.hidden; } };
}
