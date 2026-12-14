// Publica la versión de pruebas (prueba/index.html) en el juego de todos (index.html)
// solo si el botón PUBLICAR la ha pedido con una firma válida de la clave de admin.
import {readFileSync,writeFileSync,existsSync,appendFileSync} from 'fs';
const FB=process.env.FB_URL;
const PK=JSON.parse(process.env.ADM_PK||'{"kty":"EC","crv":"P-256","x":"Walf3JLRQdvEkIeyTAm6v-0eWaf0Z72KEHbj3mSwrmM","y":"oa6Zc35NoXos3EjqaCDbddhVYkOEQKW1KY34ZXMnPmw"}');
const out=(k,v)=>{if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,k+'='+v+'\n');console.log(k,v)};
const r=await fetch(FB+'/salas/_pub.json');const st=r.ok?(await r.json())||{}:{};const q=st.req;
if(!q||typeof q.t!=='number'||typeof q.s!=='string'){out('pub',0);process.exit(0)}
const last=existsSync('prueba/last.json')?(JSON.parse(readFileSync('prueba/last.json','utf8')).t||0):0;
if(q.t<=last||Date.now()-q.t>7*864e5){out('pub',0);process.exit(0)}
const key=await crypto.subtle.importKey('jwk',PK,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
const ok=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,Buffer.from(q.s,'base64'),new TextEncoder().encode('PUBLISH|'+q.t));
if(!ok){console.log('firma no válida');out('pub',0);process.exit(0)}
let html=readFileSync('prueba/index.html','utf8');const n=html.length;
html=html.replace(/<script id="paTest">[\s\S]*?<\/script>/,'');
if(html.length===n||html.includes('PA_TEST=1;')){console.log('no se encontró el marcador de pruebas');out('pub',0);process.exit(1)}
writeFileSync('index.html',html);
let sw=readFileSync('sw.js','utf8');sw=sw.replace(/const C='pique-v(\d+)(?:-p\d+)?'/,(m,a)=>`const C='pique-v${a}-p${q.t}'`);writeFileSync('sw.js',sw);
writeFileSync('prueba/last.json',JSON.stringify({t:q.t})+'\n');
out('pub',1);out('t',q.t);
