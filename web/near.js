// The pictures in the rooms are small while they are far away. When a visitor comes near one, its sharp version takes its place, and it is let go again once they leave, so a phone never holds them all
import * as THREE from 'three';
const NAMES = ['L1', 'L2', 'R1', 'R2', 'R3', 'P1', 'P2', 'W2', 'W3', 'D1', 'text', 'rel1', 'rel2', 'painting', 'draw', 'photo', 'niche', 'blue', 'chestf', 'ac'];
export function createNear({ root, renderer }) {
  const small = matchMedia('(pointer: coarse)').matches, NEAR = small ? 2.7 : 4.6, AWAY = small ? 4 : 7.5, list = []; let busy = false, floor = null;
  root.updateMatrixWorld(true);
  root.traverse(o => {
    const t = o.isMesh && o.material.map, n = t && /tex\/([\w-]+)\.jpg/.exec(t.image?.currentSrc || t.image?.src || '')?.[1]; if (!n) return;
    if (n === 'floor') { floor = { n, t, at: null, low: t.image, on: false }; return; }
    if (!NAMES.includes(n) || list.some(q => q.t === t)) return;
    const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); list.push({ n, t, at: [c.x, -c.z], low: t.image, on: false });
  });
  if (floor && !small && renderer.capabilities.maxTextureSize >= 4096) list.push(floor);
  const show = (q, i) => { q.t.dispose(); q.t.image = i; q.t.needsUpdate = true; renderer.initTexture(q.t); };
  async function sharpen(q) {
    busy = true;
    try {
      let i = new Image(); i.src = `tex/hd/${q.n}.webp`; await i.decode();
      if (small && i.width > 900) { const c = document.createElement('canvas'), k = Math.max(.72, 800 / i.width); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); i = c; }
      show(q, i); q.on = true;
    } catch { q.off = true; } // the small one stays
    busy = false;
  }
  return {
    list, get busy() { return busy; },
    update(me) {
      if (busy) return; let next = null, best = NEAR;
      for (const q of list) { const e = me.lv ? 99 : q.at ? Math.hypot(q.at[0] - me.x, q.at[1] - me.d) : 3; if (q.on && e > AWAY) { show(q, q.low); q.on = false; } else if (!q.on && !q.off && e < best) { best = e; next = q; } }
      if (next) sharpen(next);
    }
  };
}
