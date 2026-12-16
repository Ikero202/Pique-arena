// Pique Arena · servidor de partidas (Cloudflare Worker + Durable Object)
// Reenvío validado de estados en tiempo real. No guarda partidas en disco.
const ok = s => typeof s === 'string' && /^[A-Za-z0-9_-]{1,48}$/.test(s);
const CORS = {'access-control-allow-origin':'*'};

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname === '/ping') return new Response('ok', {headers:CORS});
    const m = u.pathname.match(/^\/m\/([A-Za-z0-9_-]{1,64})$/);
    if (!m || req.headers.get('Upgrade') !== 'websocket')
      return new Response('Pique Arena', {status:404, headers:CORS});
    if (!ok(u.searchParams.get('id'))) return new Response('bad id', {status:400, headers:CORS});
    return env.MATCH.get(env.MATCH.idFromName(m[1])).fetch(req);
  }
};

export class Match {
  constructor(state) {
    this.state = state;
    this.last = new Map();
    this.rate = new WeakMap();
  }
  socks() { return this.state.getWebSockets(); }
  async fetch(req) {
    const id = new URL(req.url).searchParams.get('id');
    if (this.socks().length >= 16) return new Response('full', {status:429});
    for (const w of this.state.getWebSockets(id)) {
      try { w.close(4000, 'replaced'); } catch (_) {}
    }
    const [client, server] = Object.values(new WebSocketPair());
    this.state.acceptWebSocket(server, [id]);
    server.serializeAttachment({id});
    const snap = {};
    for (const [k,v] of this.last) if (k !== id) snap[k] = v;
    server.send(JSON.stringify({t:'s', p:snap}));
    return new Response(null, {status:101, webSocket:client});
  }
  idOf(ws) {
    try { return (ws.deserializeAttachment() || {}).id; } catch (_) { return null; }
  }
  webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > 16000) return;
    const id = this.idOf(ws);
    if (!id) return;
    if (msg === '0') { try { ws.send('1'); } catch (_) {} return; }

    // Límite por conexión: evita saturación accidental o spam de paquetes.
    const now = Date.now();
    const rate = this.rate.get(ws) || {start:now, count:0};
    if (now - rate.start >= 1000) { rate.start = now; rate.count = 0; }
    rate.count++;
    this.rate.set(ws, rate);
    if (rate.count > 40) return;

    // Solo retransmitimos objetos JSON válidos; nunca concatenamos JSON sin validar.
    let data;
    try { data = JSON.parse(msg); } catch (_) { return; }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return;
    const clean = JSON.stringify(data);
    this.last.set(id, clean);
    const out = JSON.stringify({t:'g', i:id, g:data});
    for (const peer of this.socks()) {
      if (peer !== ws) try { peer.send(out); } catch (_) {}
    }
  }
  bye(ws) {
    const id = this.idOf(ws);
    if (!id) return;
    if (this.state.getWebSockets(id).some(w => w !== ws && w.readyState === 1)) return;
    this.last.delete(id);
    const out = JSON.stringify({t:'l', i:id});
    for (const peer of this.socks()) if (peer !== ws) {
      try { peer.send(out); } catch (_) {}
    }
  }
  webSocketClose(ws) { this.bye(ws); }
  webSocketError(ws) { this.bye(ws); }
}
