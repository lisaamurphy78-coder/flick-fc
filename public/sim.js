/* Flick FC rules and physics, shared by the page and the server.
   Only + - * / and sqrt are used, so every phone and the server get exactly the same answer.
   Pitch: x -50..50, y -80..80. Side 0 attacks up (+y), side 1 attacks down. */
(function (root) {
const KP = 1.2, X = 50, L = 80, R = 3.6, B = 1.9, GW = 16, N = 7, DT = 1 / 160, VM = 150, KV = 28, RE = .16, KW = 3.7, KD = 1.1, KY = L - 2.8, RING = 12, GR = GW - KW, FLICKS = 3, HALF = 12, FULL = 24, MAXT = 30;
const abs = Math.abs, min = Math.min, max = Math.max, cl = (v, a, b) => v < a ? a : v > b ? b : v, len = (x, y) => Math.sqrt(x * x + y * y), r2 = v => Math.round(v * 100) / 100 + 0;
const FORM = [[-19, -56], [19, -56], [-33, -30], [0, -36], [33, -30], [-15, -17], [15, -17]];
const dir = s => s ? -1 : 1, side = i => i < N ? 0 : 1;
const cover = (b, s) => { const d = max(5, L + dir(s) * b[1]); return b[0] / len(b[0], d) * 7.5; };
function kickoff(st, s) { st.p = []; for (let q = 0; q < 2; q++) FORM.forEach(f => st.p.push([f[0] * dir(q), f[1] * dir(q)])); st.b = [0, 0]; const o = s * N; st.p[o + 5] = [0, -7.5 * dir(s)]; st.p[o + 6] = [20 * dir(s), -8 * dir(s)]; turn(st, s); st.g = [0, 0]; st.set = 'kickoff'; }
function turn(st, s) { st.turn = s; st.left = FLICKS; st.used = 0; st.set = ''; }
function fresh(ko) { const st = { k: [0, 0], n: 0, ko: ko || 0, over: 0 }; kickoff(st, st.ko); return st; }
const copy = st => ({ ...st, k: st.k.slice(), b: st.b.slice(), g: st.g.slice(), p: st.p.map(q => q.slice()) });

/* Can player i kick right now? Only if the ball's middle is inside his ring. */
const near = (st, i) => len(st.p[i][0] - st.b[0], st.p[i][1] - st.b[1]) <= RING;
/* ---------- one flick: a kick if the ball is in the ring, otherwise a move ---------- */
function begin(st, i, vx, vy, preview) {
  const s = len(vx, vy), q = s > VM ? VM / s : 1, W = { st, i, by: side(i), t: 0, p: st.p.map((a, j) => ({ x: a[0], y: a[1], vx: j === i ? vx * q : 0, vy: j === i ? vy * q : 0 })), b: { x: st.b[0], y: st.b[1], vx: 0, vy: 0 }, g: st.g.slice(), kick: near(st, i), lt: -1, lc: 0, touch: false, foul: null, save: -1, ev: null, pv: !!preview, hits: 0, snd: [] };
  if (W.kick) { /* the ball goes exactly where it is aimed; the kicker lunges to where it was */ const a = W.p[i], dx = W.b.x - a.x, dy = W.b.y - a.y, d = len(dx, dy) || 1, l = Math.sqrt(210 * max(0, d - (R + B) * .7)) * 1.12; a.vx = dx / d * l; a.vy = dy / d * l; W.b.vx = vx * q * KP; W.b.vy = vy * q * KP; W.touch = true; W.lt = W.by; W.snd.push(['kick', s * q * KP]); }
  return W;
}
const slow = (o, a, k) => { const v = len(o.vx, o.vy); if (!v) return; const w = max(0, v - (a + k * v) * DT) / v; o.vx *= w; o.vy *= w; };
function boxHit(o, r, kx, ky, e) { const cx = cl(o.x, kx - KW, kx + KW), cy = cl(o.y, ky - KD, ky + KD), dx = o.x - cx, dy = o.y - cy, d = len(dx, dy); if (d >= r) return 0; let nx, ny; if (d > 1e-6) { nx = dx / d; ny = dy / d; } else { nx = 0; ny = ky > 0 ? -1 : 1; } o.x = cx + nx * r; o.y = cy + ny * r; const vn = o.vx * nx + o.vy * ny; if (vn < 0) { o.vx -= (1 + e) * vn * nx; o.vy -= (1 + e) * vn * ny; return -vn; } return 0; }
function step(W) {
  if (W.ev) return true; W.t += DT; const p = W.p, b = W.b, n = p.length; let mov = false;
  for (let i = 0; i < n; i++) { const o = p[i]; if (!o.vx && !o.vy) continue; mov = true; o.x += o.vx * DT; o.y += o.vy * DT; slow(o, 105, .5); if (abs(o.x) > X + 4.5) { o.x = cl(o.x, -X - 4.5, X + 4.5); o.vx *= -.4; } if (abs(o.y) > L + 3) { o.y = cl(o.y, -L - 3, L + 3); o.vy *= -.4; } }
  if (b.vx || b.vy) { mov = true; b.x += b.vx * DT; b.y += b.vy * DT; slow(b, 24, .55); }
  /* keepers */
  if (!W.pv) for (let s = 0; s < 2; s++) { const ky = -dir(s) * KY; let to = W.g[s]; if (W.t - W.lc > RE && W.touch) { const vy = b.vy * -dir(s); if (vy > 15) { const t = (ky - b.y) / b.vy; to = t > 0 ? cl(b.x + b.vx * t, -GW + 1, GW - 1) : to; } else to = W.st.g[s]; } W.g[s] += cl(to - W.g[s], -KV * DT, KV * DT); }
  /* player against player */
  for (let i = 0; i < n; i++) { const a = p[i]; if (!a.vx && !a.vy) continue; for (let j = 0; j < n; j++) { if (j === i) continue; const c = p[j], dx = c.x - a.x, dy = c.y - a.y, d2 = dx * dx + dy * dy; if (d2 >= 4 * R * R || d2 === 0) continue; const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, o = (2 * R - d) / 2 + 1e-4; a.x -= nx * o; a.y -= ny * o; c.x += nx * o; c.y += ny * o; const rv = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny; if (rv <= 0) continue; const m = rv * .8; a.vx -= m * nx; a.vy -= m * ny; c.vx += m * nx; c.vy += m * ny; W.snd.push(['clack', rv]); if (i === W.i && side(j) !== W.by && !W.touch && !W.foul && rv > 14) W.foul = [c.x, c.y, j]; } for (let s = 0; s < 2; s++) boxHit(a, R, W.g[s], -dir(s) * KY, .2); }
  /* ball against players */
  for (let i = 0; i < n; i++) { const a = p[i], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, rr = R + B; if (d2 >= rr * rr || (W.kick && i === W.i && W.t < .4)) continue; const d = Math.sqrt(d2) || 1e-6, nx = d2 ? dx / d : 1, ny = d2 ? dy / d : 0, o = rr - d + 1e-4; b.x += nx * o; b.y += ny * o; const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (rv <= 0) continue; W.lt = side(i); W.lc = W.t;
    if (i === W.i && !W.touch) { /* the kick: goes partly along the player's own direction, which makes it easier to aim */ const v = len(a.vx, a.vy); let kx = nx * .5 + a.vx / v * .5, ky = ny * .5 + a.vy / v * .5; const k = len(kx, ky), sp = (.45 * v + .55 * rv) * 1.3; b.vx = kx / k * sp; b.vy = ky / k * sp; a.vx *= .55; a.vy *= .55; W.touch = true; W.snd.push(['kick', sp]); }
    else { const m = rv * 1.6; b.vx += m * .82 * nx; b.vy += m * .82 * ny; a.vx -= m * .18 * nx; a.vy -= m * .18 * ny; W.hits++; W.touch = true; W.snd.push(['tap', rv]); } }
  for (let s = 0; s < 2; s++) { const v = boxHit(b, B, W.g[s], -dir(s) * KY, .3); if (v) { W.lt = s; W.save = s; W.hits++; W.lc = W.t; W.snd.push(['save', v]); } }
  for (const gx of [-GW, GW]) for (const gy of [-L, L]) { const dx = b.x - gx, dy = b.y - gy, d = len(dx, dy); if (d < B + .6 && d > 0) { const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny; b.x = gx + nx * (B + .6); b.y = gy + ny * (B + .6); if (vn < 0) { b.vx -= 1.7 * vn * nx; b.vy -= 1.7 * vn * ny; W.hits++; W.post = W.t; W.snd.push(['post', -vn]); } } }
  if (abs(b.y) > L + B * .6 && abs(b.x) < GW) W.ev = { k: 'goal', s: b.y > 0 ? 0 : 1 };
  else if (abs(b.y) > L + B) W.ev = { k: 'end', y: b.y > 0 ? 1 : -1, x: b.x }; else if (abs(b.x) > X + B) W.ev = { k: 'line', x: b.x > 0 ? 1 : -1, y: b.y };
  else if (!mov || W.t > 9) W.ev = { k: 'rest' }; else return false; return true;
}

/* ---------- what happens after it ---------- */
function settle(st) { for (let k = 0; k < 200; k++) { let ok = true; const p = st.p; for (let i = 0; i < p.length; i++) { const a = p[i]; for (let j = i + 1; j < p.length; j++) { const c = p[j]; let dx = c[0] - a[0], dy = c[1] - a[1], d = len(dx, dy); if (d >= 2 * R + .1) continue; ok = false; if (d < .01) { dx = 1; dy = .3; d = len(dx, dy); } const o = (2 * R + .2 - min(d, 2 * R)) / 2; a[0] -= dx / d * o; a[1] -= dy / d * o; c[0] += dx / d * o; c[1] += dy / d * o; } let dx = a[0] - st.b[0], dy = a[1] - st.b[1], d = len(dx, dy); if (d < R + B + .1) { ok = false; if (d < .01) { dx = 0; dy = 1; d = 1; } a[0] = st.b[0] + dx / d * (R + B + .3); a[1] = st.b[1] + dy / d * (R + B + .3); } a[0] = cl(a[0], -X - 4.5, X + 4.5); a[1] = cl(a[1], -L - 3, L + 3); if (abs(abs(a[1]) - KY) < KD + R && abs(a[0]) < 13) a[1] = (a[1] < 0 ? -1 : 1) * (KY - KD - R - .2); } if (ok) break; } }
/* free ball for side s at x,y: nearest player stands behind it, opponents move back */
function give(st, s, x, y, ox, oy, name) {
  st.b = [x, y]; const o = s * N; let bi = o, bd = 1e9; for (let i = o; i < o + N; i++) { const d = len(st.p[i][0] - x, st.p[i][1] - y); if (d < bd) { bd = d; bi = i; } } const m = len(ox, oy); st.p[bi] = [x + ox / m * 7, y + oy / m * 7];
  for (let i = 0; i < 2 * N; i++) { if (side(i) === s) continue; const a = st.p[i]; let dx = a[0] - x, dy = a[1] - y, d = len(dx, dy); if (d < 15) { if (d < .5) { dx = -x || 1; dy = -y; d = len(dx, dy); } a[0] = x + dx / d * 15; a[1] = y + dy / d * 15; if (abs(a[0]) > X) { a[0] = cl(a[0], -X, X); const h = Math.sqrt(max(0, 225 - (a[0] - x) * (a[0] - x))); a[1] = y + (y > 0 ? -1 : 1) * h; } if (abs(a[1]) > L - 5) { a[1] = cl(a[1], -L + 5, L - 5); const h = Math.sqrt(max(0, 225 - (a[1] - y) * (a[1] - y))); a[0] = x + (x > 0 ? -1 : 1) * h; } } }
  turn(st, s); st.set = name; settle(st);
}
const goalkick = (st, s, x) => { const y = -dir(s) * (L - 17); give(st, s, x < 0 ? -11 : 11, y, 0, -dir(s), 'goalkick'); };
/* a turn finished: move the clock on, and handle half time and full time. Returns the whistle, if any. */
function tick(st) { st.n++; if (st.n === HALF) { kickoff(st, 1 - st.ko); return 'half'; } if (st.n >= FULL && (st.k[0] !== st.k[1] || st.n >= MAXT)) { st.over = 1; return 'full'; } return st.n === FULL ? 'extra' : ''; }
const clean = st => { st.b = st.b.map(r2); st.p = st.p.map(a => a.map(r2)); return st; };
function end(W) {
  const st = copy(W.st), e = W.ev, by = W.by; st.p = W.p.map(a => [a.x, a.y]); st.b = [W.b.x, W.b.y]; const ev = { k: '', s: by };
  if (e.k === 'goal' && !W.foul) { st.k[e.s]++; ev.k = 'goal'; ev.s = e.s; ev.own = e.s !== by; const gold = st.n >= FULL; kickoff(st, 1 - e.s); if (gold) { st.n++; st.over = 1; ev.w = 'full'; } else ev.w = tick(st); return { st: clean(st), ev }; }
  if (W.foul) { const s = 1 - by; let [x, y] = W.foul; x = cl(x, -X + 6, X - 6); y = dir(s) * min(dir(s) * y, L - 24); y = dir(s) * max(dir(s) * y, -L + 12); ev.k = 'foul'; ev.s = s; ev.w = tick(st); if (!ev.w || ev.w === 'extra') give(st, s, x, y, 0, -dir(s), 'freekick'); return { st: clean(st), ev }; }
  if (e.k === 'line' || e.k === 'end') {
    const s = 1 - W.lt, df = e.y > 0 ? 1 : 0; ev.s = s; ev.k = e.k === 'line' ? 'kickin' : W.lt === df ? 'corner' : 'goalkick'; if (ev.k === 'goalkick') ev.s = df; ev.w = tick(st);
    if (!ev.w || ev.w === 'extra') { if (ev.k === 'kickin') give(st, s, e.x * (X - 2.6), cl(e.y, -L + 6, L - 6), e.x, 0, 'kickin'); else if (ev.k === 'corner') { const c = e.x < 0 ? -1 : 1; give(st, s, c * (X - 3), e.y * (L - 3), c, e.y * .35, 'corner'); } else goalkick(st, df, e.x); } return { st: clean(st), ev };
  }
  if (W.save >= 0 && abs(st.b[0]) < 24 && -dir(W.save) * st.b[1] > L - 28) { ev.k = 'save'; ev.s = W.save; ev.w = tick(st); if (!ev.w || ev.w === 'extra') goalkick(st, W.save, st.b[0]); return { st: clean(st), ev }; }
  settle(st); st.set = ''; st.used |= 1 << (W.i + (W.kick ? 14 : 0)); st.left--; ev.near = W.post; if (!st.left) { ev.k = 'turn'; ev.s = 1 - by; ev.w = tick(st); if (ev.w !== 'half') turn(st, 1 - by); } return { st: clean(st), ev };
}
function pass(st0) { const st = copy(st0), ev = { k: 'turn', s: 1 - st.turn }; ev.w = tick(st); if (ev.w !== 'half') turn(st, 1 - st0.turn); return { st: clean(st), ev }; }
const can = (st, s, i) => !st.over && st.turn === s && i >= s * N && i < (s + 1) * N && !(st.used >> (i + (near(st, i) ? 14 : 0)) & 1);
function flick(st, i, vx, vy) { const W = begin(st, i, vx, vy); while (!step(W)); return { ...end(W), t: W.t }; }
/* the aiming line: where the player and the ball go if the keeper stands still */
function preview(st, i, vx, vy) { const W = begin(st, i, vx, vy, true), me = [[W.p[i].x, W.p[i].y]], ball = []; let h = -1, k = 0; while (!step(W) && W.t < 5) { if (k++ % 3 && !W.foul) continue; const a = W.p[i]; me.push([a.x, a.y]); if (W.foul) break; if (W.touch) { if (h < 0 || W.hits !== h) h = W.hits; ball.push([W.b.x, W.b.y, h]); } } if (W.touch && !W.foul) ball.push([W.b.x, W.b.y, max(0, h)]); const e = W.p[i]; return { me, ball, i, kick: W.kick, ring: [e.x, e.y, len(e.x - W.b.x, e.y - W.b.y) <= RING], foul: W.foul, out: W.ev && (W.ev.k === 'line' || W.ev.k === 'end'), goal: W.ev && W.ev.k === 'goal' }; }
function valid(st) { const num = (v, m) => typeof v === 'number' && abs(v) <= m, int = (v, m) => Number.isInteger(v) && v >= 0 && v <= m; return !!st && typeof st === 'object' && Array.isArray(st.k) && st.k.length === 2 && st.k.every(v => int(v, 99)) && Array.isArray(st.b) && st.b.length === 2 && num(st.b[0], 60) && num(st.b[1], 90) && Array.isArray(st.p) && st.p.length === 2 * N && st.p.every(a => Array.isArray(a) && a.length === 2 && num(a[0], 60) && num(a[1], 90)) && int(st.n, 40) && int(st.turn, 1) && int(st.left, 3) && int(st.used, 1 << 28) && Array.isArray(st.g) && st.g.length === 2 && st.g.every(v => num(v, GR)) && int(st.ko, 1) && int(st.over, 1) && typeof st.set === 'string' && st.set.length < 12; }
const S = { RING, GR, near, X, L, R, B, GW, N, DT, VM, KW, KD, KY, FLICKS, HALF, FULL, MAXT, fresh, copy, begin, step, end, pass, can, flick, preview, valid, side, dir, cover, cl, len };
if (typeof module !== 'undefined') module.exports = S; else root.Sim = S;
})(this);
