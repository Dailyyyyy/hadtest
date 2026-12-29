// How a visitor walks to a place: down the middle of the room, around corners in a curve, with the eyes on the best view along the way.
const { min, max, sin, cos, abs, hypot, atan2, PI, exp, ceil, sqrt } = Math, clamp = (x, a, b) => min(b, max(a, x));
const near = a => atan2(sin(a), cos(a)); // the same angle, between -180 and 180 degrees

// path: corners of the way, me first. room(x, d): how far the nearest wall is there. Gives a point about every 8 cm
export function curve(path, room) {
  const p = []; for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], n = max(1, ceil(hypot(b.x - a.x, b.d - a.d) / .08)); for (let j = i > 1 ? 1 : 0; j <= n; j++) p.push({ x: a.x + (b.x - a.x) * j / n, d: a.d + (b.d - a.d) * j / n }); }
  for (let k = 0; k < 40; k++) for (let i = 1; i < p.length - 1; i++) { const x = (p[i - 1].x + p[i + 1].x) / 2, d = (p[i - 1].d + p[i + 1].d) / 2; if (room(x, d) >= min(.3, room(p[i].x, p[i].d))) { p[i].x = x; p[i].d = d; } }
  return p;
}

const BINS = 48, BIN = 2 * PI / BINS;
// Where to look at each point of the way. walls: what blocks the view. sights: [x, d, nx, nd] of the things worth seeing. from: where the eyes are now
// end: where they should be on arrival, or undefined. goal: the [x, d] looked at there
export function gaze(p, { walls, sights, from, end, goal }) {
  const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + hypot(p[i].x - p[i - 1].x, p[i].d - p[i - 1].d));
  const S = at[at.length - 1], n = max(2, min(260, ceil(S / .2) + 1)), pick = s => { let i = 1; while (i < p.length - 1 && at[i] < s) i++; const a = p[i - 1], b = p[i] || a, k = clamp((s - at[i - 1]) / (at[i] - at[i - 1] || 1), 0, 1); return [a.x + (b.x - a.x) * k, a.d + (b.d - a.d) * k]; };
  const see = (x, d, vx, vd, far) => { let m = far; for (const s of close) { const sx = s[2] - s[0], sd = s[3] - s[1], k = vx * sd - vd * sx; if (abs(k) < 1e-9) continue; const u = ((s[0] - x) * sd - (s[1] - d) * sx) / k; if (u <= .01 || u >= m) continue; const v = ((s[0] - x) * vd - (s[1] - d) * vx) / k; if (v >= 0 && v <= 1) m = u; } return m; };
  let close = walls; const nigh = (x, d) => walls.filter(s => max(s[0], s[2]) > x - 9 && min(s[0], s[2]) < x + 9 && max(s[1], s[3]) > d - 9 && min(s[1], s[3]) < d + 9);
  const cost = [], came = [], step = S / (n - 1) || .2, turn = 3 * .2 / max(step, .08); let last = null, ahead = from;
  for (let i = 0; i < n; i++) {
    const [x, d] = pick(i * step); if (walls.length > 60) close = nigh(x, d); const [ax, ad] = pick(min(S, i * step + .9)); if (hypot(ax - x, ad - d) > .12) ahead = atan2(ax - x, ad - d);
    const wall = Array.from({ length: BINS }, (_, b) => clamp((2.4 - see(x, d, sin(b * BIN), cos(b * BIN), 2.4)) / 2.4, 0, 1) ** 2), c = new Float64Array(BINS);
    const pulls = []; for (const [sx, sd, nx, nd] of sights) { const vx = sx - x, vd = sd - d, l = hypot(vx, vd); if (l < .7 || l > 3.4 || -(vx * nx + vd * nd) / l < .35) continue; if (see(x, d, vx / l, vd / l, l + 1) > l - .3) pulls.push([atan2(vx, vd), .4]); }
    if (goal) { const vx = goal[0] - x, vd = goal[1] - d, l = hypot(vx, vd); if (l > .2 && l < 6 && see(x, d, vx / l, vd / l, l + 1) > l - .5) pulls.push([atan2(vx, vd), 1.1]); }
    for (let b = 0; b < BINS; b++) {
      const a = b * BIN; let w = 0; for (let o = -3; o <= 3; o++) w += wall[(b + o + BINS) % BINS] / 7;
      const off = abs(near(a - ahead)); c[b] = 1.7 * w + 1.1 * (1 - cos(off)) + (off > 1.35 ? 2 * (off - 1.35) : 0); for (const [t, k] of pulls) c[b] -= k * max(0, 1 - abs(near(a - t)) / .6);
      if (!i) c[b] += .6 * near(a - from) ** 2; if (i === n - 1 && end !== undefined) c[b] += 12 * near(a - end) ** 2;
    }
    const back = new Int16Array(BINS); if (last) for (let b = 0; b < BINS; b++) { let B = 1e9; for (let o = -8; o <= 8; o++) { const q = (b + o + BINS) % BINS, v = last[q] + turn * (o * BIN) ** 2; if (v < B) { B = v; back[b] = q; } } c[b] += B; }
    cost.push(c); came.push(back); last = c;
  }
  let b = last.indexOf(min(...last)); const yaw = new Array(n); for (let i = n - 1; i >= 0; i--) { yaw[i] = b * BIN; b = came[i][b]; }
  if (end !== undefined) yaw[n - 1] = end; for (let i = n - 2; i >= 0; i--) yaw[i] = yaw[i + 1] + near(yaw[i] - yaw[i + 1]);
  for (let k = 0; k < 6; k++) { let q = yaw[0]; for (let i = 1; i < n - 1; i++) { const v = (q + 2 * yaw[i] + yaw[i + 1]) / 4; q = yaw[i]; yaw[i] = v; } }
  return { length: S, at: s => { const i = clamp(s / step, 0, n - 1), j = min(n - 2, i | 0); return yaw[j] + (yaw[j + 1] - yaw[j]) * (i - j); } };
}

// Eyes and feet with some weight to them: they start and stop softly
export const TURN = 1.3, PACE = 1.35;
export function ease(o, off, dt, w = 4.6) { const n = ceil(dt / .017) || 1, h = dt / n; let e = off, go = 0; for (let i = 0; i < n; i++) { o.spin = clamp(o.spin + (w * w * e - 2 * w * o.spin) * h, -TURN, TURN); e -= o.spin * h; go += o.spin * h; } return go; }
export const pace = (v, left, off, bend, dt) => min(v + dt * 1.5, (PACE + .85 * clamp((left - 7) / 15, 0, 1)) * clamp(1.7 - abs(off) * 1.5, 0, 1), 1.15 / max(.1, bend), .06 + sqrt(1.5 * left));
export { near };
