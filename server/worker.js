// Pique Arena · servidor de partidas (Cloudflare Worker + Durable Object)
// Cada partida es un Durable Object que reenvía al momento el estado de cada jugador
// a los demás de esa partida. No guarda nada en disco.
const ok=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,48}$/.test(s);
const CORS={'access-control-allow-origin':'*'};
export default{
  async fetch(req,env){const u=new URL(req.url);
    if(u.pathname==='/ping')return new Response('ok',{headers:CORS});
    const m=u.pathname.match(/^\/m\/([A-Za-z0-9_-]{1,64})$/);
    if(!m||req.headers.get('Upgrade')!=='websocket')return new Response('Pique Arena',{status:404,headers:CORS});
    if(!ok(u.searchParams.get('id')))return new Response('bad id',{status:400});
    return env.MATCH.get(env.MATCH.idFromName(m[1])).fetch(req)}};
export class Match{
  constructor(state){this.state=state;this.last=new Map()}
  socks(){return this.state.getWebSockets()}
  async fetch(req){const id=new URL(req.url).searchParams.get('id');
    if(this.socks().length>=16)return new Response('full',{status:429});
    for(const w of this.state.getWebSockets(id))try{w.close(4000,'replaced')}catch(_){}
    const[c,s]=Object.values(new WebSocketPair());this.state.acceptWebSocket(s,[id]);s.serializeAttachment({id});
    const snap={};for(const[k,v]of this.last)if(k!==id)snap[k]=v;
    s.send(JSON.stringify({t:'s',p:snap}));
    return new Response(null,{status:101,webSocket:c})}
  idOf(ws){try{return(ws.deserializeAttachment()||{}).id}catch(_){return null}}
  webSocketMessage(ws,msg){if(typeof msg!=='string'||msg.length>16000)return;const id=this.idOf(ws);if(!id)return;
    if(msg==='0'){try{ws.send('1')}catch(_){}return}
    this.last.set(id,msg);const out='{"t":"g","i":"'+id+'","g":'+msg+'}';
    for(const w of this.socks())if(w!==ws)try{w.send(out)}catch(_){}}
  bye(ws){const id=this.idOf(ws);if(!id)return;if(this.state.getWebSockets(id).some(w=>w!==ws&&w.readyState===1))return;this.last.delete(id);
    const out=JSON.stringify({t:'l',i:id});for(const w of this.socks())if(w!==ws)try{w.send(out)}catch(_){}}
  webSocketClose(ws){this.bye(ws)}
  webSocketError(ws){this.bye(ws)}}
