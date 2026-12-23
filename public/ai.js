/* Computer opponent: tries lots of flicks in the simulator and keeps the best, then its finger wobbles. */
(function (root) {
const S = typeof require !== 'undefined' ? require('./sim.js') : root.Sim;
function worth(r, st0, s) {
  const { st, ev } = r, d = S.dir(s), dg = st.k[s] - st0.k[s], og = st.k[1 - s] - st0.k[1 - s]; if (dg) return 1000; if (og) return -1000; let v = ev.k === 'foul' ? -90 : 0; const b = st.b, y = b[1] * d, mine = st.turn === s;
  v += y * .9 - Math.abs(b[0]) * .25 * (y > 30 ? 1 : .3); if (ev.k === 'save') v -= 15; if (ev.k === 'corner' && mine) v += 8;
  let us = 1e9, th = 1e9; st.p.forEach((a, i) => { const o = S.side(i), q = S.dir(o), D = S.len(a[0] - b[0], a[1] - b[1]) + ((a[1] - b[1]) * q > 0 ? 18 : 0) + (o === s && mine && !S.can(st, s, i) ? 60 : 0); if (o === s) us = Math.min(us, D); else th = Math.min(th, D); });
  v += mine ? 34 - Math.min(60, us) : Math.min(50, th) * .5 - Math.min(50, us) * .3; if (mine && st.left) { const gx = -b[0], gy = d * S.L - b[1], G = S.len(gx, gy); if (G < 75) { v += (75 - G) * .5; } } return v;
}
function think(st, s, tries, rnd) {
  rnd = rnd || Math.random; let best = null; const own = []; for (let i = s * S.N; i < (s + 1) * S.N; i++) if (S.can(st, s, i)) own.push(i); if (!own.length) return null; own.sort((a, b) => S.len(st.p[a][0] - st.b[0], st.p[a][1] - st.b[1]) - S.len(st.p[b][0] - st.b[0], st.p[b][1] - st.b[1]));
  for (let k = 0; k < tries; k++) { const i = own[Math.min(own.length - 1, Math.floor(rnd() * rnd() * own.length))], a = st.p[i]; let dx = st.b[0] - a[0], dy = st.b[1] - a[1], m = S.len(dx, dy); if (S.near(st, i)) { const d = S.dir(s); if (rnd() < .5) { dx = (rnd() * 2 - 1) * S.GW - st.b[0]; dy = d * S.L - st.b[1]; } else { const t = own[Math.floor(rnd() * own.length)], q = st.p[t]; if (t !== i && rnd() < .5) { dx = q[0] - st.b[0]; dy = q[1] - st.b[1]; } else { dx = rnd() * 2 - 1; dy = d * (rnd() * 1.6 - .5); } } m = S.len(dx, dy) || 1; } const w = S.near(st, i) ? (rnd() - .5) * .16 : rnd() < .85 ? (rnd() - .5) * 2 * 9 / m : (rnd() - .5) * 6; const ux = dx / m - w * dy / m, uy = dy / m + w * dx / m, n = S.len(ux, uy), sp = 25 + rnd() * 125, vx = ux / n * sp, vy = uy / n * sp, v = worth(S.flick(st, i, vx, vy), st, s); if (!best || v > best.v) best = { i, vx, vy, v }; }
  return best;
}
function wobble(m, deg, rnd) { rnd = rnd || Math.random; const g = () => (rnd() + rnd() + rnd() - 1.5) * 1.15, a = g() * deg * Math.PI / 180, q = 1 + g() * deg * .02, c = Math.cos(a), s = Math.sin(a); return { i: m.i, vx: (m.vx * c - m.vy * s) * q, vy: (m.vx * s + m.vy * c) * q }; }
const A = { think, wobble, worth }; if (typeof module !== 'undefined') module.exports = A; else root.AI = A;
})(this);
