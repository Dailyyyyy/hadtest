// Two floors to walk on: the studio with HaYehudim Street, and the Cardo that passes below them. Each has its walls, its
// height of the ground, and a grid for finding the way. A gate is a line on the stairs: whoever crosses it changes floor.
const { min, max, abs, hypot, round, floor, ceil } = Math, clamp = (x, a, b) => min(b, max(a, x));
const cut = (ax, ad, bx, bd, s) => { const rx = bx - ax, rd = bd - ad, sx = s[2] - s[0], sd = s[3] - s[1], q = rx * sd - rd * sx; if (abs(q) < 1e-12) return false; const u = ((s[0] - ax) * sd - (s[1] - ad) * sx) / q, v = ((s[0] - ax) * rd - (s[1] - ad) * rx) / q; return u > 0 && u <= 1 && v >= 0 && v <= 1; };

export function createLevels({ R, start }) {
  const L = [{ segs: [], view: [] }, { segs: [], view: [] }], FAR = 1.05; let G = null, gates = [], N = 0, room = null, grid = null, near = new Set();
  const cell = (x, d) => clamp(round((d - G.d0) / G.c), 0, G.h - 1) * G.w + clamp(round((x - G.x0) / G.c), 0, G.w - 1), pos = c => ({ x: G.x0 + (c % N % G.w) * G.c, d: G.d0 + floor(c % N / G.w) * G.c, lv: c / N | 0 });
  // which floor someone is on after a step
  const after = (x, d, x1, d1, lv) => { for (const g of gates) if (cut(x, d, x1, d1, g)) lv = 1 - lv; return lv; };
  function build(o) {
    G = o.G; gates = o.gates || []; N = G.w * G.h; room = new Float32Array(2 * N).fill(FAR); grid = new Uint8Array(2 * N); near = new Set(); const free = new Uint8Array(2 * N);
    L.forEach((l, lv) => { l.segs = o.segs[lv].filter(s => hypot(s[2] - s[0], s[3] - s[1]) > .01); l.view = l.segs.filter(s => !s.low);
      for (const s of l.segs) { const bx = s[2] - s[0], bd = s[3] - s[1], q = bx * bx + bd * bd, j0 = max(0, ceil((min(s[1], s[3]) - FAR - G.d0) / G.c)), j1 = min(G.h - 1, floor((max(s[1], s[3]) + FAR - G.d0) / G.c));
        for (let j = j0; j <= j1; j++) { const d = G.d0 + j * G.c - s[1], i0 = max(0, ceil((min(s[0], s[2]) - FAR - G.x0) / G.c)), i1 = min(G.w - 1, floor((max(s[0], s[2]) + FAR - G.x0) / G.c));
          for (let i = i0; i <= i1; i++) { const x = G.x0 + i * G.c - s[0], t = clamp((x * bx + d * bd) / q, 0, 1), m = hypot(x - bx * t, d - bd * t), c = lv * N + j * G.w + i; if (m < room[c]) room[c] = m; } } } });
    for (let c = 0; c < 2 * N; c++) free[c] = room[c] >= R + .015 ? 1 : 0;
    for (const g of gates) for (let j = 0; j < G.h; j++) { const d = G.d0 + j * G.c; if (d < min(g[1], g[3]) - .3 || d > max(g[1], g[3]) + .3) continue; for (let i = 0; i < G.w; i++) { const x = G.x0 + i * G.c; if (x > min(g[0], g[2]) - .3 && x < max(g[0], g[2]) + .3) near.add(j * G.w + i); } }
    const q = [cell(...start)]; grid[q[0]] = 1; // only what can be reached from the front door
    while (q.length) { const c = q.pop(), i = c % N % G.w; for (const [o, e] of [[1, 1], [-1, -1], [G.w, 0], [-G.w, 0]]) { if (e && (i + e < 0 || i + e >= G.w)) continue; const n = step(c, o); if (n >= 0 && free[n] && !grid[n]) { grid[n] = 1; q.push(n); } } }
  }
  function step(c, o) { const lv = c / N | 0, a = c - lv * N, b = a + o; if (b < 0 || b >= N) return -1; if (near.size && near.has(a)) { const p = pos(a), q = pos(b); return after(p.x, p.d, q.x, q.d, lv) * N + b; } return lv * N + b; }
  function nearest(x, d, lv = 0) { const c0 = lv * N + cell(x, d); if (grid[c0]) return c0; let b = -1, B = 1e9; const ci = round((x - G.x0) / G.c), cj = round((d - G.d0) / G.c);
    for (let r = 1; r < max(G.w, G.h); r++) { if (b >= 0 && r * G.c > Math.sqrt(B) + G.c) break; for (let j = cj - r; j <= cj + r; j++) { if (j < 0 || j >= G.h) continue; const k = abs(j - cj) === r ? 1 : 2 * r; for (let i = ci - r; i <= ci + r; i += k) { if (i < 0 || i >= G.w) continue; const c = lv * N + j * G.w + i; if (grid[c]) { const e = (G.x0 + i * G.c - x) ** 2 + (G.d0 + j * G.c - d) ** 2; if (e < B) { B = e; b = c; } } } } } return b < 0 ? cell(...start) : b; }
  const roomAt = (x, d, lv = 0) => { let m = 9; for (const s of L[lv].segs) { const bx = s[2] - s[0], bd = s[3] - s[1], t = clamp(((x - s[0]) * bx + (d - s[1]) * bd) / (bx * bx + bd * bd), 0, 1); m = min(m, hypot(x - s[0] - bx * t, d - s[1] - bd * t)); } return m; };
  // the way there: corners of a path through the middle of the rooms and lanes
  function route(from, x, d, lv) {
    const a = nearest(from.x, from.d, from.lv), z = nearest(x, d, lv), came = new Int32Array(2 * N).fill(-1), cost = new Float32Array(2 * N).fill(1e9), H = [], zp = pos(z); cost[a] = 0;
    const est = c => { const p = pos(c); return p.lv === zp.lv ? hypot(p.x - zp.x, p.d - zp.d) / G.c : 0; }; // on the other floor the stairs may be far off the straight line
    const put = (f, c) => { let i = H.length; H.push([f, c]); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, take = () => { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let k = i; const u = 2 * i + 1; if (u < H.length && H[u][0] < H[k][0]) k = u; if (u + 1 < H.length && H[u + 1][0] < H[k][0]) k = u + 1; if (k === i) break; [H[k], H[i]] = [H[i], H[k]]; i = k; } } return t; };
    put(0, a); const done = new Uint8Array(2 * N);
    while (H.length) { const c = take()[1]; if (c === z) break; if (done[c]) continue; done[c] = 1;
      for (const [o, w] of [[1, 1], [-1, 1], [G.w, 1], [-G.w, 1], [G.w + 1, 1.41], [G.w - 1, 1.41], [-G.w + 1, 1.41], [-G.w - 1, 1.41]]) { const n = step(c, o); if (n < 0 || !grid[n]) continue; const e = cost[c] + w * (1 + 5 * max(0, 1 - room[n] / .8) ** 2); if (e < cost[n] - 1e-4) { cost[n] = e; came[n] = c; put(e + est(n), n); } } }
    const path = []; for (let c = z; c >= 0 && c !== a; c = came[c]) path.unshift({ ...pos(c), c });
    const out = []; let cur = { x: from.x, d: from.d, lv: from.lv };
    const clear = (p, q, need) => { const n = ceil(hypot(q.x - p.x, q.d - p.d) / .05); let lv = p.lv, px = p.x, pd = p.d; for (let i = 1; i <= n; i++) { const x = p.x + (q.x - p.x) * i / n, d = p.d + (q.d - p.d) * i / n; lv = after(px, pd, x, d, lv); px = x; pd = d; const c = lv * N + cell(x, d); if (!grid[c] || room[c] < need) return false; } return lv === q.lv; };
    for (let i = 0; i < path.length;) { // pull the string tight
      let j = min(path.length - 1, i + 160); const m = []; { let v = .55; for (let k = i; k <= j; k++) m.push(v = min(v, room[path[k].c])); }
      while (j > i && !clear(cur, path[j], m[j - i] * .85)) j -= j - i > 40 ? 4 : 1; if (j < i) j = i; out.push(path[j]); cur = path[j]; i = j + 1; }
    if (out.length && cur.lv === lv && hypot(cur.x - x, cur.d - d) < .15 && roomAt(x, d, lv) > R + .01) out[out.length - 1] = { x, d, lv }; return out.map(({ x, d, lv }) => ({ x, d, lv }));
  }
  return { L, build, after, nearest, pos: c => pos(c), cell, route, roomAt, grid: () => grid, quick: (x, d, lv) => room[lv * N + cell(x, d)] };
}
