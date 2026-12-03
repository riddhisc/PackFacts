'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const video=$('#video'),cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});
const det='BarcodeDetector' in window?new BarcodeDetector({formats:['qr_code']}):null;
let stream,cams=[],ci=0,run=false,lastV='',lastT=0,torch=false,cur='';
const say=t=>$('#status').textContent=t,vis=(e,v)=>e.hidden=!v;
const el=(t,txt,c)=>{const e=document.createElement(t);if(txt!=null)e.textContent=txt;if(c)e.className=c;return e};
const dl=(name,data,type)=>{const a=el('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e3)};

// tabs
$$('nav button').forEach(b=>b.onclick=()=>{$$('nav button').forEach(x=>x.classList.toggle('on',x===b));
 ['scan','make','hist'].forEach(t=>vis($('#'+t),t===b.dataset.tab));if(b.dataset.tab!=='scan'&&run)stop();if(b.dataset.tab==='hist')renderHist()});

// decode + camera
async function decode(src,w,h){
 if(det){try{const r=await det.detect(src);if(r[0])return r[0].rawValue}catch{}}
 if(!window.jsQR)return null;cv.width=w;cv.height=h;cx.drawImage(src,0,0,w,h);
 const d=cx.getImageData(0,0,w,h),c=jsQR(d.data,w,h,{inversionAttempts:'attemptBoth'});return c&&c.data}
async function start(){try{stream&&stream.getTracks().forEach(t=>t.stop());
 stream=await navigator.mediaDevices.getUserMedia({video:cams.length?{deviceId:{exact:cams[ci].deviceId}}:{facingMode:'environment'}});
 cams=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');
 video.srcObject=stream;await video.play();run=true;vis($('#start'),0);vis(video,1);vis($('.frame'),1);vis($('#stop'),1);vis($('#switch'),cams.length>1);
 vis($('#torch'),!!(stream.getVideoTracks()[0].getCapabilities?.().torch));say('Point at a QR code');loop()}
 catch(e){say(e.name==='NotAllowedError'?'Camera blocked. Allow it in browser settings, or scan an image.':'Camera unavailable: '+e.message)}}
function stop(){run=false;stream&&stream.getTracks().forEach(t=>t.stop());video.srcObject=null;vis(video,0);vis($('.frame'),0);vis($('#start'),1);['#stop','#switch','#torch'].forEach(s=>vis($(s),0))}
async function loop(){if(!run)return;if(video.readyState>=2){const v=await decode(video,video.videoWidth,video.videoHeight);
 if(v&&(v!==lastV||Date.now()-lastT>3000)){lastV=v;lastT=Date.now();navigator.vibrate&&navigator.vibrate(60);show(v)}}
 setTimeout(()=>requestAnimationFrame(loop),120)}
async function scanFile(f){if(!f||!f.type.startsWith('image/'))return say('Choose an image file.');
 try{const b=await createImageBitmap(f),v=await decode(b,b.width,b.height);v?show(v):say('No QR code found in that image.')}catch{say('Could not read that image.')}}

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
 if(/^geo:/i.test(t))return{type:'Location',f:{Coordinates:t.slice(4)},w:[],a:[['Open in maps',()=>window.open('https://www.google.com/maps?q='+encodeURIComponent(t.slice(4).split('?')[0]),'_blank','noopener')]]};
 if(/^mailto:|^tel:|^sms:/i.test(t))return{type:t.split(':')[0].toUpperCase(),f:{Value:t.replace(/^\w+:/,'')},w:[],a:[['Open',()=>location.href=t]]};
 return{type:'Text',f:{},w:[],a:[]}}
function show(t){cur=t;const p=parse(t);$('#type').textContent=p.type;
 const W=$('#warns');W.replaceChildren();
 if(p.type==='Link'&&!p.w.length)W.append(el('div','No common scam signs found. Still check the address.','warn ok'));
 p.w.forEach(m=>W.append(el('div',(p.info?'ℹ ':'⚠ ')+m,p.info?'warn ok':'warn')));
 const d=$('#fields');d.replaceChildren();for(const[k,v]of Object.entries(p.f))if(v){d.append(el('dt',k),el('dd',v))}
 $('#raw').textContent=t;const A=$('#acts');A.replaceChildren();
 [...p.a,['Copy text',()=>navigator.clipboard.writeText(t)]].forEach(([n,f])=>{const b=el('button',n);b.onclick=async()=>{try{await f();say(n+' ✓')}catch{say('Failed')}};A.append(b)});
 vis($('#result'),1);$('#result').scrollIntoView({behavior:'smooth',block:'nearest'});save(t)}

// history
const K='qr-hist',load=()=>{try{return JSON.parse(localStorage.getItem(K))||[]}catch{return[]}};
function save(t){try{localStorage.setItem(K,JSON.stringify([{t,d:new Date().toISOString()},...load().filter(x=>x.t!==t)].slice(0,100)))}catch{}}
function renderHist(){const u=$('#list');u.replaceChildren();const h=load();if(!h.length)u.append(el('li','Nothing scanned yet.','sub'));
 h.forEach(x=>{const l=el('li'),b=el('button',x.t);b.onclick=()=>{$$('nav button')[0].click();show(x.t)};l.append(b);u.append(l)})}
$('#csv').onclick=()=>dl('qr-history.csv','time,content\n'+load().map(x=>x.d+',"'+x.t.replace(/"/g,'""')+'"').join('\n'),'text/csv');
$('#clear').onclick=()=>{try{localStorage.removeItem(K)}catch{}renderHist()};

// create
const FORMS={url:[['text','Link or text']],wifi:[['ssid','Network name'],['pw','Password'],['sec','Security (WPA, WEP or nopass)','WPA']],
 upi:[['pa','UPI ID (name@bank)'],['pn','Payee name'],['am','Amount (optional)'],['tn','Note (optional)']],vcard:[['fn','Full name'],['tel','Phone'],['em','Email'],['org','Organisation']]};
const BUILD={url:v=>v.text,wifi:v=>`WIFI:T:${v.sec||'WPA'};S:${v.ssid};P:${v.pw};;`,
 upi:v=>'upi://pay?'+new URLSearchParams(Object.fromEntries(Object.entries({pa:v.pa,pn:v.pn,am:v.am,tn:v.tn,cu:'INR'}).filter(e=>e[1]))),
 vcard:v=>`BEGIN:VCARD\nVERSION:3.0\nFN:${v.fn}\nTEL:${v.tel||''}\nEMAIL:${v.em||''}\nORG:${v.org||''}\nEND:VCARD`};
function form(){const f=$('#form');f.replaceChildren();FORMS[$('#kind').value].forEach(([id,l,dv])=>{const L=el('label',l),i=el('input');i.id='f_'+id;if(dv)i.value=dv;i.oninput=gen;L.append(i);f.append(L)});gen()}
function gen(){const k=$('#kind').value,v={};FORMS[k].forEach(([id])=>v[id]=$('#f_'+id).value.trim());
 const main=FORMS[k][0][0];if(!v[main]||!window.qrcode){vis($('#out'),0);return}
 const q=qrcode(0,'M');q.addData(BUILD[k](v));q.make();
 $('#qr').innerHTML=q.createSvgTag({cellSize:8,margin:4,scalable:true}).replace(/fill="black"/g,`fill="${$('#fg').value}"`);vis($('#out'),1)}
$('#kind').onchange=form;$('#fg').oninput=gen;
$('#dsvg').onclick=()=>dl('qr.svg',$('#qr').innerHTML,'image/svg+xml');
$('#dpng').onclick=()=>{const s=$('#qr svg'),img=new Image(),u=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(s)],{type:'image/svg+xml'}));
 img.onload=()=>{const c=el('canvas');c.width=c.height=1024;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,1024,1024);g.drawImage(img,0,0,1024,1024);
  c.toBlob(b=>{const a=el('a');a.href=URL.createObjectURL(b);a.download='qr.png';a.click()});URL.revokeObjectURL(u)};img.src=u};

// wiring
$('#start').onclick=start;$('#stop').onclick=stop;$('#switch').onclick=()=>{ci=(ci+1)%cams.length;start()};
$('#torch').onclick=async()=>{torch=!torch;try{await stream.getVideoTracks()[0].applyConstraints({advanced:[{torch}]})}catch{say('Torch unsupported')}};
$('#file').onchange=e=>{scanFile(e.target.files[0]);e.target.value=''};
addEventListener('dragover',e=>{e.preventDefault();document.body.classList.add('drag')});addEventListener('dragleave',()=>document.body.classList.remove('drag'));
addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('drag');scanFile(e.dataTransfer.files[0])});
addEventListener('paste',e=>{const f=[...e.clipboardData.files][0];f&&scanFile(f)});
document.addEventListener('visibilitychange',()=>{document.hidden&&run&&stop()});
if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){$('#start').disabled=true;say('Camera needs HTTPS. You can still scan images.')}
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
form();
