/* Flick FC server: serves the page, and referees online matches. It replays every flick itself, so both phones always agree. */
const http = require('http'), fs = require('fs'), path = require('path'), { WebSocketServer } = require('ws'), S = require('./public/sim.js');
const PUB = path.join(__dirname, 'public'), LIMIT = +process.env.MOVE_MS || 45000, STALE = 13000, KEEP = 3600e3;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  let u; try { u = decodeURIComponent(q.url.split('?')[0]); } catch (e) { r.writeHead(400).end(); return; }
  if (u === '/healthz') { r.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok'); return; }
  const f = path.normalize(path.join(PUB, u === '/' ? 'index.html' : u)); if (!f.startsWith(PUB + path.sep)) { r.writeHead(404).end(); return; }
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); return; } r.writeHead(200, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }).end(b); });
});
const rooms = new Map(), wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 }), now = () => Date.now();
const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
const here = p => !!p && !!p.ws && now() - p.at < STALE, both = R => here(R.ps[0]) && here(R.ps[1]);
const view = (R, s, x) => ({ t: 'm', me: s, ps: R.ps.map(p => p && { n: p.n, kit: p.kit, on: here(p) }), st: R.st, seq: R.seq, left: R.dl - now(), ...x });
const sync = (R, x) => { R.sig = R.ps.map(here).join(); R.ps.forEach((p, s) => p && send(p.ws, view(R, s, x))); };
function act(R, by, i, vx, vy, late) {
  let st, t = 0; if (i < 0) st = S.pass(R.st).st; else { const r = S.flick(R.st, i, vx, vy); st = r.st; t = r.t; }
  const g = R.st.g; R.gt = now() + t * 1000;
  R.st = st; R.seq++; R.dl = now() + LIMIT + t * 1000 + 2500; R.ps.forEach(p => p && send(p.ws, { t: 'f', by, i, vx, vy, g, st, seq: R.seq, left: R.dl - now(), late: late ? 1 : 0 }));
}
wss.on('connection', ws => {
  let R = null, s = -1, p = null; ws.on('error', () => {});
  ws.on('message', d => {
    let m; try { m = JSON.parse(d); } catch (e) { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'join' && !p) {
      const k = String(m.room || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8), id = String(m.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 16); if (!k || !id) return;
      R = rooms.get(k); if (!R) { if (rooms.size > 2000) return ws.close(); R = { k, ps: [null, null], st: null, seq: 0, dl: 0, ko: Math.random() < .5 ? 0 : 1, used: now() }; if (S.valid(m.st) && Number.isInteger(m.seq) && m.seq >= 0 && m.seq < 1e5) { R.st = S.copy(m.st); R.seq = m.seq; R.dl = now() + LIMIT; if (m.seat === 1) R.ps[0] = { id: '', n: 'Friend', kit: 1, ws: null, at: 0 }; } rooms.set(k, R); }
      s = R.ps.findIndex(q => q && q.id === id); if (s < 0) s = R.ps.findIndex(q => !q); if (s < 0) s = R.ps.findIndex(q => !here(q)); if (s < 0) { R = null; send(ws, { t: 'full' }); return ws.close(); }
      const old = R.ps[s]; p = R.ps[s] = { id, ws, at: now(), n: String(m.n || '').trim().slice(0, 10) || 'Player ' + (s + 1), kit: Math.max(0, Math.min(5, m.kit | 0)) }; if (old && old.ws && old.ws !== ws) old.ws.close(); R.used = now();
      if (!R.st && both(R)) { R.st = S.fresh(R.ko); R.dl = now() + LIMIT + 4000; } sync(R); return;
    }
    if (!p || p.ws !== ws) return; p.at = now(); R.used = now();
    if (m.t === 'hi') { send(ws, { t: 'hi', seq: R.seq }); if (R.sig !== R.ps.map(here).join()) sync(R); return; }
    if (m.t === 'sync') return send(ws, view(R, s, { force: 1 }));
    if (!R.st) return;
    if (m.t === 'aim' && R.st.turn === s && !R.st.over) { const q = R.ps[1 - s]; if (q && Number.isInteger(m.i)) send(q.ws, { t: 'aim', i: m.i, seq: R.seq }); return; } /* who is being lined up, never where the shot is going */
    if (m.t === 'gk') { /* a player slides his own keeper: only while the ball is still, and no faster than a hand could */ if (R.st.over || !Number.isFinite(m.x) || m.seq !== R.seq || now() < (R.gt || 0)) return; const e = Math.min(1, (now() - (p.gk || 0)) / 1000), d = 8 + 60 * e, c = R.st.g[s]; p.gk = now(); R.st.g[s] = Math.round(S.cl(S.cl(m.x, c - d, c + d), -S.GR, S.GR) * 100) / 100; const q = R.ps[1 - s]; if (q) send(q.ws, { t: 'gk', s, x: R.st.g[s] }); return; }
    if (m.t === 'act') { const ok = m.seq === R.seq && R.st.turn === s && !R.st.over && (m.i === -1 || (Number.isInteger(m.i) && Number.isFinite(m.vx) && Number.isFinite(m.vy) && Math.abs(m.vx) <= 200 && Math.abs(m.vy) <= 200 && S.can(R.st, s, m.i))); if (!ok) return send(ws, view(R, s, { force: 1 })); return act(R, s, m.i, m.vx || 0, m.vy || 0); }
    if (m.t === 'again' && R.st.over && both(R)) { R.ko = 1 - R.st.ko; R.st = S.fresh(R.ko); R.seq++; R.dl = now() + LIMIT + 3000; sync(R, { fresh: 1 }); return; }
    if (m.t === 'bye') { const q = p; p = null; q.ws = null; ws.close(); if (!R.ps.some(x => x && x.ws) && !R.st) rooms.delete(R.k); else { if (!R.st) R.ps[s] = null; sync(R); } }
  });
  ws.on('close', () => { if (!p || p.ws !== ws) return; p.ws = null; sync(R); });
});
let lastT = now(); setInterval(() => { const n = now(), gap = n - lastT; lastT = n; rooms.forEach(R => { if (n - R.used > KEEP) { R.ps.forEach(p => p && p.ws && p.ws.close()); rooms.delete(R.k); return; } const sig = R.ps.map(here).join(); if (sig !== R.sig) sync(R); if (!R.st || R.st.over) return; if (!both(R)) R.dl += gap; else if (n > R.dl) act(R, R.st.turn, -1, 0, 0, true); }); }, 1000);
server.listen(process.env.PORT || 3000, () => console.log('Flick FC on ' + (process.env.PORT || 3000)));
