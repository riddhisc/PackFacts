'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const video=$('#video'),cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});
const det='BarcodeDetector' in window?new BarcodeDetector({formats:['qr_code']}):null;
let stream,cams=[],ci=0,run=false,lastV='',lastT=0,torch=false,cur='';
const toast=t=>{const d=el('div',t,'toast');document.body.append(d);setTimeout(()=>d.remove(),2200)},say=t=>{$('#status').textContent=t;/✓/.test(t)&&toast(t)},vis=(e,v)=>e.hidden=!v;
const el=(t,txt,c)=>{const e=document.createElement(t);if(txt!=null)e.textContent=txt;if(c)e.className=c;return e};
const dl=(name,data,type)=>{const a=el('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e3)};

// tabs
$$('nav button').forEach(b=>b.onclick=()=>{$$('nav button').forEach(x=>x.classList.toggle('on',x===b));
 ['scan','make','hist','xfer','ocr'].forEach(t=>vis($('#'+t),t===b.dataset.tab));if(b.dataset.tab!=='scan'&&run)stop();TAB=b.dataset.tab;if(TAB!=='xfer')xstop();if(b.dataset.tab==='hist')renderHist()});

// decode + camera
async function decode(src,w,h){
 if(det){try{const r=await det.detect(src);if(r[0])return r[0].rawValue}catch{}}
 if(!window.jsQR)return null;cv.width=w;cv.height=h;cx.drawImage(src,0,0,w,h);
 const d=cx.getImageData(0,0,w,h),c=jsQR(d.data,w,h,{inversionAttempts:'attemptBoth'});return c&&c.data}
async function start(sc){try{stream&&stream.getTracks().forEach(t=>t.stop());
 stream=sc?await navigator.mediaDevices.getDisplayMedia({video:true}):await navigator.mediaDevices.getUserMedia({video:cams.length?{deviceId:{exact:cams[ci].deviceId}}:{facingMode:'environment'}});
 cams=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');
 video.srcObject=stream;stream.getVideoTracks()[0].onended=()=>run&&stop();await video.play();run=true;vis($('#idle'),0);vis(video,1);vis($('.frame'),1);vis($('#stop'),1);vis($('#switch'),cams.length>1&&!sc);
 vis($('#torch'),!!(stream.getVideoTracks()[0].getCapabilities?.().torch));say('Point at a QR code');loop()}
 catch(e){say(e.name==='NotAllowedError'?'Camera blocked. Allow it in browser settings, or scan an image.':'Camera unavailable: '+e.message)}}
function stop(){run=false;stream&&stream.getTracks().forEach(t=>t.stop());video.srcObject=null;vis(video,0);vis($('.frame'),0);vis($('#idle'),1);['#stop','#switch','#torch'].forEach(s=>vis($(s),0))}
async function loop(){if(!run)return;if(video.readyState>=2){const v=await decode(video,video.videoWidth,video.videoHeight);
 if(v&&(v!==lastV||Date.now()-lastT>3000)){lastV=v;lastT=Date.now();onCode(v)}}
 setTimeout(()=>requestAnimationFrame(loop),120)}
async function scanFile(f){if(!f||!f.type.startsWith('image/'))return say('Choose an image file.');
 try{const b=await createImageBitmap(f),v=await decode(b,b.width,b.height);v?(show(v),ocr(f,1)):(say('No QR code found. Reading text instead…'),document.querySelector('[data-tab=ocr]').click(),ocr(f))}catch{say('Could not read that image.')}}

// analysis: what is this, and is it safe?
const SHORT=/^(bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|cutt\.ly|rb\.gy|shorturl\.at|t\.ly|ow\.ly)$/i;
function risks(u){const w=[];let x;try{x=new URL(u)}catch{return['Not a valid link']}const h=x.hostname;
 if(x.protocol==='http:')w.push('Not encrypted (http)');
 if(/^\d+(\.\d+){3}$/.test(h))w.push('Uses a raw IP address instead of a name');
 if(h.includes('xn--'))w.push('Lookalike characters in the domain (possible spoof)');
 if(SHORT.test(h))w.push('Link shortener: the real destination is hidden');
 if(x.username)w.push('Has text before @ that disguises the real site');
 if(/\.(zip|mov|top|xyz|click|work)$/i.test(h))w.push('Domain ending often used in scams');
 if(h.split('.').length>4)w.push('Unusually many subdomains');return w}
function parse(t){const q=k=>{try{return new URL(t).searchParams.get(k)}catch{return null}};
 if(/^https?:\/\//i.test(t))return{type:'Link',f:{Site:new URL(t).hostname,URL:t},w:risks(t),a:[['Open link',()=>window.open(t,'_blank','noopener,noreferrer')]]};
 if(/^upi:\/\/pay/i.test(t)){const am=q('am');return{type:'UPI payment',f:{'Pay to':q('pn'),'UPI ID':q('pa'),Amount:am?'₹'+am:'Not set (you enter it)',Note:q('tn')},
  w:['Confirm the name matches the person or shop before paying'].concat(q('mc')?[]:[]),info:1,a:[['Open in UPI app',()=>location.href=t]]}}
 if(/^WIFI:/i.test(t)){const g=k=>((t.match(new RegExp('(?:^|;|:)'+k+':((?:\\\\.|[^;])*)','i'))||[])[1]||'').replace(/\\(.)/g,'$1');
  return{type:'Wi-Fi',f:{Network:g('S'),Security:g('T')||'none',Password:g('P')},w:[],a:[['Copy password',()=>navigator.clipboard.writeText(g('P'))]]}}
 if(/^BEGIN:VCARD/i.test(t)){const g=k=>(t.match(new RegExp('^'+k+'[^:]*:(.*)$','im'))||[])[1];
  return{type:'Contact',f:{Name:g('FN'),Phone:g('TEL'),Email:g('EMAIL'),Org:g('ORG')},w:[],a:[['Save contact',()=>dl('contact.vcf',t,'text/vcard')]]}}
 if(/^BEGIN:VEVENT|^BEGIN:VCALENDAR/i.test(t))return{type:'Event',f:{},w:[],a:[['Save to calendar',()=>dl('event.ics',/VCALENDAR/i.test(t)?t:'BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'+t+'\r\nEND:VCALENDAR','text/calendar')]]};
 if(/^QRS1\|/.test(t))return{type:'Secret (encrypted)',f:{},w:['Encrypted message. Enter the passphrase to read it.'],info:1,a:[['Decrypt',async()=>{const p=prompt('Passphrase');if(!p)return;show(await dec(t,p))}]]};
 if(/^geo:/i.test(t))return{type:'Location',f:{Coordinates:t.slice(4)},w:[],a:[['Open in maps',()=>window.open('https://www.google.com/maps?q='+encodeURIComponent(t.slice(4).split('?')[0]),'_blank','noopener')]]};
 if(/^mailto:|^tel:|^sms:/i.test(t))return{type:t.split(':')[0].toUpperCase(),f:{Value:t.replace(/^\w+:/,'')},w:[],a:[['Open',()=>location.href=t]]};
 return{type:'Text',f:{},w:[],a:[]}}
function show(t){render(parse(t),t,1)}
function render(p,t,sv){cur=t;$('#type').textContent=p.type;
 const W=$('#warns');W.replaceChildren();
 if(p.type==='Link'&&!p.w.length)W.append(el('div','No common scam signs found. Still check the address.','warn ok'));
 p.w.forEach(m=>W.append(el('div',(p.info?'ℹ ':'⚠ ')+m,p.info?'warn ok':'warn')));
 const d=$('#fields');d.replaceChildren();for(const[k,v]of Object.entries(p.f))if(v){d.append(el('dt',k),el('dd',v))}
 $('#raw').textContent=t;const A=$('#acts');A.replaceChildren();
 [...p.a,['Copy text',()=>navigator.clipboard.writeText(t)],...(navigator.share&&t?[['Share',()=>navigator.share({text:t})]]:[])].forEach(([n,f])=>{const b=el('button',n);b.onclick=async()=>{try{await f();say(n+' ✓')}catch{say('Failed')}};A.append(b)});
 vis($('#result'),1);$('#result').scrollIntoView({behavior:'smooth',block:'nearest'});sv&&save(t)}

// history
const K='qr-hist',load=()=>{try{return JSON.parse(localStorage.getItem(K))||[]}catch{return[]}};
function save(t){try{localStorage.setItem(K,JSON.stringify([{t,d:new Date().toISOString()},...load().filter(x=>x.t!==t)].slice(0,100)))}catch{}}
function renderHist(){const u=$('#list');u.replaceChildren();const h=load();if(!h.length)u.append(el('li','Nothing scanned yet.','sub'));
 h.forEach(x=>{const l=el('li'),b=el('button');b.append(el('span',x.t,'ht'),el('small',new Date(x.d).toLocaleString()));b.onclick=()=>{document.querySelector('[data-tab=scan]').click();show(x.t)};l.append(b);u.append(l)})}
$('#csv').onclick=()=>dl('qr-history.csv','time,content\n'+load().map(x=>x.d+',"'+x.t.replace(/"/g,'""')+'"').join('\n'),'text/csv');
$('#clear').onclick=()=>{try{localStorage.removeItem(K)}catch{}renderHist()};

// create
const FORMS={secret:[['text','Secret message'],['pass','Passphrase']],url:[['text','Link or text']],wifi:[['ssid','Network name'],['pw','Password'],['sec','Security (WPA, WEP or nopass)','WPA']],
 upi:[['pa','UPI ID (name@bank)'],['pn','Payee name'],['am','Amount (optional)'],['tn','Note (optional)']],vcard:[['fn','Full name'],['tel','Phone'],['em','Email'],['org','Organisation']]};
const BUILD={secret:v=>enc(v.text,v.pass),url:v=>v.text,wifi:v=>`WIFI:T:${v.sec||'WPA'};S:${v.ssid};P:${v.pw};;`,
 upi:v=>'upi://pay?'+new URLSearchParams(Object.fromEntries(Object.entries({pa:v.pa,pn:v.pn,am:v.am,tn:v.tn,cu:'INR'}).filter(e=>e[1]))),
 vcard:v=>`BEGIN:VCARD\nVERSION:3.0\nFN:${v.fn}\nTEL:${v.tel||''}\nEMAIL:${v.em||''}\nORG:${v.org||''}\nEND:VCARD`};
function form(){const f=$('#form');f.replaceChildren();FORMS[$('#kind').value].forEach(([id,l,dv])=>{const L=el('label',l),i=el('input');i.id='f_'+id;if(dv)i.value=dv;i.oninput=gen;L.append(i);f.append(L)});gen()}
async function gen0(){try{const k=$('#kind').value,v={};FORMS[k].forEach(([id])=>v[id]=$('#f_'+id).value.trim());
 const main=FORMS[k][0][0];if(!v[main]||!window.qrcode||(k==='secret'&&!v.pass)){vis($('#out'),0);return}
 const q=qrcode(0,'M');q.addData(await BUILD[k](v));q.make();
 $('#qr').innerHTML=q.createSvgTag({cellSize:8,margin:4,scalable:true}).replace(/fill="black"/g,`fill="${$('#fg').value}"`);vis($('#out'),1)}catch{vis($('#out'),0)}}
let GT;function gen(){clearTimeout(GT);GT=setTimeout(gen0,300)}
$('#kind').onchange=form;$('#fg').oninput=gen;
$('#dsvg').onclick=()=>dl('qr.svg',$('#qr').innerHTML,'image/svg+xml');
$('#dpng').onclick=()=>{const s=$('#qr svg'),img=new Image(),u=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(s)],{type:'image/svg+xml'}));
 img.onload=()=>{const c=el('canvas');c.width=c.height=1024;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,1024,1024);g.drawImage(img,0,0,1024,1024);
  c.toBlob(b=>{const a=el('a');a.href=URL.createObjectURL(b);a.download='qr.png';a.click()});URL.revokeObjectURL(u)};img.src=u};

// wiring
$('#start').onclick=()=>start();$('#scr').onclick=()=>start(1);if(!(navigator.mediaDevices&&navigator.mediaDevices.getDisplayMedia))vis($('#scr'),0);$('#stop').onclick=stop;$('#switch').onclick=()=>{ci=(ci+1)%cams.length;start()};
$('#torch').onclick=async()=>{torch=!torch;try{await stream.getVideoTracks()[0].applyConstraints({advanced:[{torch}]})}catch{say('Torch unsupported')}};
$('#file').onchange=e=>{scanFile(e.target.files[0]);e.target.value=''};
addEventListener('dragover',e=>{e.preventDefault();document.body.classList.add('drag')});addEventListener('dragleave',()=>document.body.classList.remove('drag'));
addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('drag');(TAB==='ocr'?ocr:scanFile)(e.dataTransfer.files[0])});
addEventListener('paste',e=>{const f=[...e.clipboardData.files][0];f&&(TAB==='ocr'?ocr:scanFile)(f)});
document.addEventListener('visibilitychange',()=>{document.hidden&&run&&stop()});
if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){$('#start').disabled=true;say('Camera needs HTTPS. You can still scan images.')}
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
form();

// crypto + transfer helpers
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const zip=async(u,C)=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new C('deflate-raw'))).arrayBuffer());
const key=async(p,salt)=>{const m=await crypto.subtle.importKey('raw',new TextEncoder().encode(p),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:250000,hash:'SHA-256'},m,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])};
async function enc(txt,p){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),
 ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(p,salt),new TextEncoder().encode(txt)));return`QRS1|${b64(salt)}|${b64(iv)}|${b64(ct)}`}
async function dec(t,p){const[,s,i,c]=t.split('|');return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(i)},await key(p,unb64(s)),unb64(c)))}

// QR Drop: receive (any scanned QRD1 frame feeds this)
let rx=null;
async function onCode(v){
 if(!v.startsWith('QRD1|')){navigator.vibrate&&navigator.vibrate(60);return show(v)}
 const[,id,i,n,d]=v.split('|');if(!rx||rx.id!==id)rx={id,n:+n,p:{}};rx.p[+i]=d;const c=Object.keys(rx.p).length;
 vis($('#prog'),1);$('#prog').value=c/rx.n;say(`Receiving transfer: ${c} of ${rx.n} frames`);
 if(c<rx.n)return;
 const s=Array.from({length:rx.n},(_,k)=>rx.p[k]).join('');rx=null;vis($('#prog'),0);
 try{const raw=await zip(unb64(s),DecompressionStream),nl=raw[0],name=new TextDecoder().decode(raw.slice(1,1+nl)),data=raw.slice(1+nl);
  navigator.vibrate&&navigator.vibrate([60,40,60]);
  if(!name)show(new TextDecoder().decode(data));
  else render({type:'File received',f:{Name:name,Size:Math.ceil(data.length/1024)+' KB'},w:[],a:[['Download',()=>dl(name,data,'application/octet-stream')]]},'',0)}
 catch{say('Transfer failed. Try again.')}}

// QR Drop: send
let xfile=null,xtimer;const xi=t=>$('#xi').textContent=t;
$('#xf').onchange=e=>{xfile=e.target.files[0];$('#xn').textContent=xfile?xfile.name+' ('+Math.ceil(xfile.size/1024)+' KB)':''};
$('#xgo').onclick=async()=>{
 if(!window.CompressionStream||!window.qrcode)return xi('Not supported in this browser.');
 let name='',data;
 if(xfile){if(xfile.size>150e3)return xi('Keep files under 150 KB (about 2 minutes to send).');name=xfile.name.slice(0,60);data=new Uint8Array(await xfile.arrayBuffer())}
 else{const t=$('#xt').value;if(!t)return xi('Enter text or choose a file.');data=new TextEncoder().encode(t)}
 const nb=new TextEncoder().encode(name),raw=new Uint8Array(1+nb.length+data.length);raw[0]=nb.length;raw.set(nb,1);raw.set(data,1+nb.length);
 const s=b64(await zip(raw,CompressionStream)),id=Math.random().toString(36).slice(2,6),n=Math.ceil(s.length/350);let i=0;clearInterval(xtimer);
 const tick=()=>{const q=qrcode(0,'L');q.addData(`QRD1|${id}|${i}|${n}|${s.slice(i*350,i*350+350)}`);q.make();
  $('#xq').innerHTML=q.createSvgTag({cellSize:6,margin:4,scalable:true});$('#xp').value=(i+1)/n;
  xi(`Frame ${i+1} of ${n}. Keep the other device pointed here until it finishes.`);i=(i+1)%n};
 vis($('#xp'),1);vis($('#xstop'),1);tick();xtimer=setInterval(tick,1000/$('#xs').value)};
function xstop(){clearInterval(xtimer);vis($('#xstop'),0)}$('#xstop').onclick=xstop;

// OCR: image to text, with every word and letter
let TAB='ocr',ow=null,olang='',oD=null,osel=-1;
const oi=t=>{$('#os').textContent=t;/✓/.test(t)&&toast(t)};
function collect(d,key){if(d[key]&&d[key].length)return d[key];const o=[];
 (d.blocks||[]).forEach(b=>b.paragraphs.forEach(p=>p.lines.forEach(l=>l.words.forEach(w=>{if(key==='words')o.push(w);else(w.symbols||[]).forEach(s=>o.push(s))}))));return o}
async function ocr(f,bg){
 if(!f||!f.type.startsWith('image/'))return oi('Choose an image file.');
 if(!window.Tesseract)return oi('The text engine did not load. Check your connection and reload.');
 const bmp=await createImageBitmap(f),sc=Math.min(1,2000/Math.max(bmp.width,bmp.height)),c=$('#oc');
 c.width=Math.round(bmp.width*sc);c.height=Math.round(bmp.height*sc);const g=c.getContext('2d');
 g.filter=$('#oe').checked?'grayscale(1) contrast(1.4)':'none';g.drawImage(bmp,0,0,c.width,c.height);g.filter='none';
 vis($('#ow'),1);vis($('#oprog'),1);$('#ob').replaceChildren();$('#chips').replaceChildren();$('#ot').value='';vis($('#oq'),0);vis($('#od'),0);
 const code=await decode(c,c.width,c.height);if(code){mini(parse(code),code,$('#oqb'));vis($('#oq'),1);save(code)}
 try{const lang=$('#ol').value;
  if(!ow||olang!==lang){ow&&await ow.terminate();olang=lang;oi('Loading language data (first time only)…');
   ow=await Tesseract.createWorker(lang,1,{logger:m=>{if(m.progress!=null){$('#oprog').value=m.progress;oi(m.status+' '+Math.round(m.progress*100)+'%')}}})}
  oi('Reading…');const{data}=await ow.recognize(c,{},{blocks:true});oD=data;$('#ot').value=data.text.trim();drawDetails($('#ot').value);
  const W=collect(data,'words'),S=collect(data,'symbols'),avg=W.length?Math.round(W.reduce((a,w)=>a+w.confidence,0)/W.length):0;
  $('#oinfo').textContent=`Found ${W.length} words and ${S.length} letters. On average it is ${avg}% sure.`;drawOcr();oi(W.length?'Done':'No text found. Try a clearer or larger image.');bg&&W.length&&toast('Text found in this image. Open the Text tab to view it.')}
 catch(e){oi('Could not read the image: '+e.message)}
 vis($('#oprog'),0)}
const lvl=c=>c<60?'bad':c<80?'mid':'good';
function drawOcr(){if(!oD)return;const items=collect(oD,$('#om').value).slice(0,2500),c=$('#oc'),B=$('#ob'),H=$('#chips');B.replaceChildren();H.replaceChildren();osel=-1;
 items.forEach((it,i)=>{const b=it.bbox,d=el('div',null,'bx '+lvl(it.confidence));
  d.style.cssText=`left:${b.x0/c.width*100}%;top:${b.y0/c.height*100}%;width:${(b.x1-b.x0)/c.width*100}%;height:${(b.y1-b.y0)/c.height*100}%`;d.title=it.text+' · '+Math.round(it.confidence)+'%';d.onclick=()=>pick(i,it);B.append(d);
  const h=el('button',it.text,'chip '+lvl(it.confidence));h.onclick=()=>pick(i,it);H.append(h)})}
function pick(i,it){$$('#ob .sel,#chips .sel').forEach(x=>x.classList.remove('sel'));$('#ob').children[i].classList.add('sel');const h=$('#chips').children[i];h.classList.add('sel');h.scrollIntoView({block:'nearest'});
 $('#opick').textContent=`"${it.text}" · ${Math.round(it.confidence)}% sure`}
$('#om').onchange=drawOcr;$('#of').onchange=e=>{ocr(e.target.files[0]);e.target.value=''};
$('#ocopy').onclick=async()=>{try{await navigator.clipboard.writeText($('#ot').value);oi('Copied ✓')}catch{oi('Copy failed')}};
$('#otxt').onclick=()=>dl('text.txt',$('#ot').value,'text/plain');

// Important details + code card
const DATE=/\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b|\b\d{1,2}\s(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?,?\s\d{2,4}\b/gi;
function details(t){const m=r=>[...new Set((t.match(r)||[]).map(s=>s.trim().replace(/[.,;:]+$/,'')))];
 return{'Phone numbers':m(/(?:\+\d{1,3}[\s-]?)?(?:\(?\d{2,5}\)?[\s-]?)?\d{3,5}[\s-]?\d{3,5}/g).filter(s=>{const d=s.replace(/\D/g,'').length;return d>=8&&d<=15}),
  Emails:m(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g),Links:m(/(?:https?:\/\/|www\.)[^\s]+/gi),Amounts:m(/(?:₹|Rs\.?|INR|\$|€|£)\s?\d[\d,]*(?:\.\d+)?/gi),Dates:m(DATE)}}
function drawDetails(t){const B=$('#odb');B.replaceChildren();let n=0;
 for(const[k,v]of Object.entries(details(t)))if(v.length){n++;B.append(el('dt',k));const r=el('div',null,'row');
  v.forEach(x=>{const b=el('button',x,'chip dn');b.onclick=async()=>{try{await navigator.clipboard.writeText(x);toast('Copied ✓')}catch{}};r.append(b)});B.append(r)}
 vis($('#od'),n>0)}
$('#ot').oninput=()=>drawDetails($('#ot').value);
function mini(p,t,root){root.replaceChildren();root.append(el('span',p.type,'tag'));
 p.w.forEach(m=>root.append(el('div',(p.info?'ℹ ':'⚠ ')+m,p.info?'warn ok':'warn')));
 const d=el('dl');for(const[k,v]of Object.entries(p.f))if(v)d.append(el('dt',k),el('dd',v));root.append(d,el('pre',t));
 const r=el('div',null,'row');[...p.a,['Copy',()=>navigator.clipboard.writeText(t)]].forEach(([n,f],i)=>{const b=el('button',n);if(!i)b.className='primary';
  b.onclick=async()=>{try{await f();toast(n+' ✓')}catch{toast('Failed')}};r.append(b)});root.append(r)}
