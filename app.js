'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const say=t=>$('#status').textContent=t,vis=(e,v)=>e.hidden=!v;
const NUT=[['energy','Energy','kcal'],['protein','Protein','g'],['carbs','Carbohydrates','g'],['sugars','Sugars','g'],['fat','Fat','g'],['sat','Saturated fat','g'],['fibre','Fibre','g'],['salt','Salt','g']];
const fmt=(v,u)=>v==null||isNaN(v)?'–':(Math.round(v*10)/10)+' '+u;
let P=null,H5=null,ow=null;

// --- label parsing lives in parse.js; this converts a chosen column to per 100 g ---
function labelN(L,mode){const s=L[mode];if(!s)return null;const k=mode==='serving'&&L.servingSize?100/L.servingSize:1;
 return Object.fromEntries(Object.entries(s).map(([a,v])=>[a,v==null?null:Math.round(v*k*10)/10]))}

// --- barcode: camera and photo (html5-qrcode works in every browser) ---
const h5=()=>H5||(H5=new Html5Qrcode('reader',{formatsToSupport:[Html5QrcodeSupportedFormats.EAN_13,Html5QrcodeSupportedFormats.EAN_8,Html5QrcodeSupportedFormats.UPC_A,Html5QrcodeSupportedFormats.UPC_E,Html5QrcodeSupportedFormats.CODE_128,Html5QrcodeSupportedFormats.CODE_39],verbose:false}));
async function startCam(){if(!window.Html5Qrcode)return say('The scanner did not load. Check your connection and reload.');
 try{vis($('#viewer'),1);await h5().start({facingMode:'environment'},{fps:10,qrbox:{width:280,height:140}},c=>{stopCam();lookup(c)},()=>{});say('Point the camera at the barcode.')}
 catch(e){vis($('#viewer'),0);fail(/NotAllowed|denied|permission/i.test(String(e))?'Camera access is blocked. Allow it in your browser site settings, or use Upload a photo, or type the number.':'The camera could not start. Use Upload a photo, or type the number.')}}
async function stopCam(){try{await H5.stop()}catch{}vis($('#viewer'),0)}
async function onFile(f){if(!f||!f.type.startsWith('image/'))return say('Choose an image file.');
 if(!window.Html5Qrcode)return say('The scanner did not load. Check your connection and reload.');
 say('Looking for a barcode…');try{return lookup(await h5().scanFile(f,false))}catch{}
 readLabel(f)}

// --- no barcode: read the nutrition table with text recognition ---
async function readLabel(f){if(!window.Tesseract)return say('The text reader did not load. Check your connection and reload.');
 vis($('#prog'),1);
 try{const b=await createImageBitmap(f),sc=Math.min(1,2000/Math.max(b.width,b.height)),c=document.createElement('canvas');
  c.width=b.width*sc|0;c.height=b.height*sc|0;const g=c.getContext('2d');g.filter='grayscale(1) contrast(1.3)';g.drawImage(b,0,0,c.width,c.height);
  say('No barcode found. Reading the label (the first time downloads language data)…');
  ow=ow||await Tesseract.createWorker('eng',1,{logger:m=>{if(m.progress!=null)$('#prog').value=m.progress}});
  const{data}=await ow.recognize(c),L=parseLabel(data.text),cnt=o=>o?Object.values(o).filter(v=>v!=null).length:0,mode=cnt(L.per100)>=2?'per100':cnt(L.serving)>=2?'serving':null;
  if(!mode)fail("We couldn't find a nutrition table in that photo. Try a sharper, closer photo of just the table, in good light.",[['Choose another photo',()=>$('#file').click()]]);
  else{show({name:'Nutrition label',brand:'Read from your photo',n:labelN(L,mode),label:L,mode,src:'label'});say('')}}
 catch{fail("That image could not be read. Try a different photo.")}
 vis($('#prog'),0)}

// --- barcode lookup in Open Food Facts ---
async function lookup(code){code=String(code).replace(/\D/g,'');if(code.length<8||code.length>14)return say('Enter a barcode with 8 to 14 digits.');
 if(!navigator.onLine)return fail("You're offline. Barcode lookups need internet, but you can still read a nutrition label from a photo.",[['Read a label photo',()=>$('#file').click()]]);say('Looking up '+code+'…');vis($('#sk'),1);
 const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),10000);
 try{const r=await fetch('https://world.openfoodfacts.org/api/v2/product/'+code+'?fields=product_name,brands,quantity,image_front_small_url,nutriments,nutriscore_grade,ingredients_text,allergens_tags,traces_tags,ingredients_analysis_tags',{signal:ac.signal});clearTimeout(tm);
  const d=await r.json(),p=d.product;
  if(!(d.status===1||d.status==='success')||!p)return say('No product found for '+code+'. Try a photo of its nutrition table instead.');
  const m=p.nutriments||{},v=x=>x==null||x===''?null:+x;
  const n={energy:v(m['energy-kcal_100g']),protein:v(m.proteins_100g),carbs:v(m.carbohydrates_100g),sugars:v(m.sugars_100g),fat:v(m.fat_100g),sat:v(m['saturated-fat_100g']),fibre:v(m.fiber_100g),salt:v(m.salt_100g)};
  if(Object.values(n).every(x=>x==null))return say('Found "'+(p.product_name||code)+'" but it has no nutrition values. Try a photo of the nutrition table.');
  const sc=(p.nutriscore_grade||'').toLowerCase();
  show({name:p.product_name||'Unnamed product',brand:p.brands,qty:p.quantity,img:p.image_front_small_url,n,ing:p.ingredients_text,
   allergens:(p.allergens_tags||[]).map(a=>a.replace(/^\w+:/,'').replace(/-/g,' ')),score:/^[a-e]$/.test(sc)?sc:'',alTags:(p.allergens_tags||[]).map(a=>a.replace(/^\w+:/,'')),traces:(p.traces_tags||[]).map(a=>a.replace(/^\w+:/,'')),diet:p.ingredients_analysis_tags||[],src:'db'});
  say('');remember(code,p.product_name)}
 catch(e){fail(e&&e.name==='AbortError'?'The product database is taking too long to answer.':'Could not reach the product database.',[['Try again',()=>lookup(code)],['Read a label photo',()=>$('#file').click()]])}finally{vis($('#sk'),0)}}

// --- results ---
function show(p,keep){P=p;
 $('#head').innerHTML=`<div class="row">${p.img?`<img src="${esc(p.img)}" alt="" referrerpolicy="no-referrer">`:''}<div><h2>${esc(p.name)}</h2><p class="sub">${esc([p.brand,p.qty].filter(Boolean).join(' · '))}</p></div>${p.score?`<span class="ns ns-${p.score}">Nutri-Score ${p.score.toUpperCase()}</span>`:''}</div>`;
 $('#tbl').innerHTML='<tr><th></th><th>Per 100 g</th><th id="pth"></th></tr>'+NUT.map(([k,l,u])=>`<tr${k==='sugars'||k==='sat'?' class="in"':''}><th>${l}</th><td>${p.src==='label'?`<input type="number" step="any" data-k="${k}" value="${p.n[k]??''}" aria-label="${l}">${u}`:fmt(p.n[k],u)}</td><td class="pp" data-k="${k}" data-u="${u}"></td></tr>`).join('');
 $('#srcnote').textContent=p.src==='label'?'Read from your photo. Values are shown per 100 g (a serving column is converted using the serving size). Fix any value that looks wrong.':'Data from Open Food Facts. Values are per 100 g.';
 const L=p.label;$('#colsel').innerHTML=L&&L.per100&&L.serving?`<fieldset class="seg"><legend>Which column should I use?</legend><label><input type="radio" name="col" value="per100"${p.mode==='per100'?' checked':''}>Per 100 g</label><label><input type="radio" name="col" value="serving"${p.mode==='serving'?' checked':''}>Per serving${L.servingSize?' ('+L.servingSize+' g)':''}</label></fieldset>${p.mode==='serving'&&!L.servingSize?'<label>Serving size in grams<input id="ssz" type="number" min="1"></label><p class="sub">Enter it so the serving column can be converted to per 100 g.</p>':''}`:'';
 $('#ing').innerHTML=p.src==='label'?'<h2>Ingredients</h2><p class="sub">Ingredients are not read from a label photo. Scan the barcode to try the database.</p>':`<h2>Ingredients</h2><p>${esc(p.ing||'Not listed for this product.')}</p>${p.allergens.length?`<div class="warn">Contains: ${esc(p.allergens.join(', '))}</div>`:''}<p class="sub">Allergen information may be incomplete. Check the pack.</p>`;
 vis($('#how'),0);vis($('#demo'),0);document.body.classList.add('has-result');vis($('#res'),1);draw();alertBanner();keep||$('#res').scrollIntoView({behavior:'smooth',block:'start'})}
function draw(){const k=(+$('#grams').value||100)/100;$('#pth').textContent=Math.round(k*100)+' g portion';
 $('#tiles').innerHTML=[['energy','Energy','kcal'],['protein','Protein','g'],['carbs','Carbs','g'],['fat','Fat','g']].map(([a,l,u])=>`<div class="tile"><b>${fmt(P.n[a]==null?null:P.n[a]*k,u)}</b><span>${l}</span></div>`).join('');
 $$('#tbl .pp').forEach(td=>{const v=P.n[td.dataset.k];td.textContent=fmt(v==null?null:v*k,td.dataset.u)})}
$('#grams').oninput=()=>P&&draw();
$('#tbl').oninput=e=>{const k=e.target.dataset.k;if(k&&P){P.n[k]=e.target.value===''?null:+e.target.value;draw()}};

// --- recent ---
const RK='pf-recent',rec=()=>{try{return JSON.parse(localStorage.getItem(RK))||[]}catch{return[]}};
function remember(c,n){try{localStorage.setItem(RK,JSON.stringify([{c,n:n||c},...rec().filter(x=>x.c!==c)].slice(0,10)))}catch{}drawRecent()}
function drawRecent(){const r=rec(),u=$('#list');u.replaceChildren();r.forEach(x=>{const li=document.createElement('li'),b=document.createElement('button');b.textContent=x.n;b.onclick=()=>lookup(x.c);li.append(b);u.append(li)});vis($('#recent'),r.length>0)}

// --- wiring ---
$('#cam').onclick=startCam;$('#stop').onclick=stopCam;
$('#file').onchange=e=>{onFile(e.target.files[0]);e.target.value=''};
$('#manual').onsubmit=e=>{e.preventDefault();lookup($('#code').value)};
addEventListener('dragover',e=>e.preventDefault());addEventListener('drop',e=>{e.preventDefault();onFile(e.dataTransfer.files[0])});
addEventListener('paste',e=>{const f=[...e.clipboardData.files][0];f&&onFile(f)});
document.addEventListener('visibilitychange',()=>{document.hidden&&stopCam()});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
drawRecent();

$('#colsel').onchange=e=>{if(!P||!P.label)return;if(e.target.name==='col')P.mode=e.target.value;else if(e.target.id==='ssz')P.label.servingSize=+e.target.value||null;else return;P.n=labelN(P.label,P.mode);show(P,1)};

// --- allergen and diet profile (stored on this device only) ---
const AL={peanuts:['peanuts'],'tree nuts':['nuts'],milk:['milk'],eggs:['eggs'],gluten:['gluten'],soy:['soybeans'],fish:['fish'],shellfish:['crustaceans','molluscs'],sesame:['sesame-seeds'],mustard:['mustard'],celery:['celery']},DIET=['vegan','vegetarian'],PK='pf-profile';
const prof=()=>{try{return JSON.parse(localStorage.getItem(PK))||[]}catch{return[]}};
const pcount=()=>{const n=prof().length;$('#pcount').textContent=n?n+' selected':'None selected'};
[...Object.keys(AL),...DIET].forEach(k=>{const l=document.createElement('label'),i=document.createElement('input');l.className='pc';i.type='checkbox';i.checked=prof().includes(k);
 i.onchange=()=>{const n=prof().filter(x=>x!==k);if(i.checked)n.push(k);try{localStorage.setItem(PK,JSON.stringify(n))}catch{}pcount();alertBanner()};
 l.append(i,k[0].toUpperCase()+k.slice(1));$('#pchips').append(l)});pcount();
function alertBanner(){const A=$('#alert'),on=prof(),set=(c,t)=>{A.className='alert '+c;A.textContent=t;vis(A,1)};
 if(!P||!on.length)return vis(A,0);
 if(P.src!=='db')return set('neu','Allergen check needs a barcode lookup, because a label photo does not include ingredients. Check the pack.');
 const has=P.alTags||[],tr=P.traces||[],dt=P.diet||[],hit=[],may=[],unk=[];
 on.forEach(k=>{if(AL[k]){if(AL[k].some(t=>has.includes(t)))hit.push(k);else if(AL[k].some(t=>tr.includes(t)))may.push(k)}
  else if(dt.includes('en:non-'+k))hit.push('not '+k);else if(!dt.includes('en:'+k))unk.push(k)});
 if(hit.length)return set('bad','Contains from your list: '+hit.join(', ')+'.'+(may.length?' May also contain traces of: '+may.join(', ')+'.':'')+' Always check the pack.');
 if(may.length)return set('bad','May contain traces of: '+may.join(', ')+'. Always check the pack.');
 if(!has.length&&!tr.length&&!dt.length&&!P.ing)return set('neu','Not enough data to check this product against your list. Check the pack.');
 if(unk.length)return set('neu','No allergen matches found, but the database does not say if it is '+unk.join(' or ')+'. Check the pack.');
 set('ok',"No matches with your list in this product's data. Data can be incomplete, so always check the pack.")}

// --- friendly errors, theme toggle ---
function fail(msg,acts=[]){const s=$('#status');s.replaceChildren(document.createTextNode(msg+' '));acts.forEach(([t,f])=>{const b=document.createElement('button');b.textContent=t;b.className='mini';b.onclick=f;s.append(b)})}
const TK='pf-theme';let th=null;try{th=localStorage.getItem(TK)}catch{}
function applyTheme(){const r=document.documentElement;th?r.dataset.theme=th:delete r.dataset.theme;$('#theme').textContent='Theme: '+(th?th[0].toUpperCase()+th.slice(1):'Auto')}
$('#theme').onclick=()=>{th=th===null?'dark':th==='dark'?'light':null;try{th?localStorage.setItem(TK,th):localStorage.removeItem(TK)}catch{}applyTheme()};applyTheme();

// --- offline ---
const net=()=>vis($('#net'),!navigator.onLine);addEventListener('online',net);addEventListener('offline',net);net();
$('#warm').onclick=async()=>{if(!window.Tesseract)return fail('The label reader is not loaded yet. Check your connection and reload.');say('Downloading the label reader for offline use…');
 try{ow=ow||await Tesseract.createWorker('eng',1,{});say('Ready. Label reading now works offline. ✓')}catch{fail('Could not download it. Check your connection.',[['Try again',()=>$('#warm').click()]])}};
