// Pure nutrition-label parser. No DOM access, so it runs in the browser and in Node tests.
(function(g){
const KEYS=['energy','protein','carbs','sugars','fat','sat','fibre','salt'];
const RX={energy:/energy|calor|kcal/,protein:/protein/,carbs:/carbohydrate|carbs/,sugars:/sugar/,fat:/^\W*(?:total\s+)?fats?\b/,sat:/saturat/,fibre:/fib(?:re|er)/,salt:/\bsalt\b/,sodium:/sodium/};
const num=s=>+s.replace(/,(?=\d{3}(?!\d))/g,'').replace(',','.');
function values(line,key){
 const re=/(\d+(?:[.,]\d+)*)\s*(kcal|cal|kj|mg|µg|mcg|g)?(?![a-z\d])\s*(%)?/gi,out=[];let m;
 while((m=re.exec(line))){if(m[3])continue;out.push({v:num(m[1]),u:(m[2]||'').toLowerCase()})}
 if(key==='energy'){const k=out.filter(o=>/^k?cal$/.test(o.u));
  return k.length?k.map(o=>o.v):out.some(o=>o.u==='kj')?out.filter(o=>o.u==='kj').map(o=>Math.round(o.v/4.184)):out.filter(o=>!o.u).map(o=>o.v)}
 return out.filter(o=>o.u!=='kj').map(o=>key==='sodium'&&(o.u==='mg'||(!o.u&&o.v>20))?o.v/1000:o.v)}
function parseLabel(text){
 const t=String(text||'').replace(/\r/g,'').replace(/[|]/g,' '),low=t.toLowerCase();
 const iA=low.search(/100\s*(?:g|ml)/),iB=low.search(/per\s*(?:serv|portion|pack)/);
 const order=iA>=0&&iB>=0?(iA<iB?['per100','serving']:['serving','per100']):iB>=0?['serving']:['per100'];
 const cols={per100:{},serving:{}},done=new Set();
 for(const ln of t.split('\n')){const l=ln.toLowerCase();
  for(const k of Object.keys(RX)){if(done.has(k)||!RX[k].test(l)||(k==='energy'&&/from fat/.test(l)))continue;
   const v=values(ln,k);if(!v.length)continue;done.add(k);order.forEach((c,i)=>{if(v[i]!=null)cols[c][k]=v[i]});break}}
 const fill=c=>{const o=Object.fromEntries(KEYS.map(k=>[k,cols[c][k]??null]));
  if(o.salt==null&&cols[c].sodium!=null)o.salt=Math.round(cols[c].sodium*2.5*100)/100;return o};
 const sm=low.match(/serv(?:ing|e)s?\s*size[^\d]{0,15}(\d+(?:[.,]\d+)?)\s*(?:g|ml)/)||low.match(/per\s*serv\w*\s*\(?\s*(\d+(?:[.,]\d+)?)\s*(?:g|ml)/);
 return{order,per100:order.includes('per100')?fill('per100'):null,serving:order.includes('serving')?fill('serving'):null,servingSize:sm?num(sm[1]):null}}
g.parseLabel=parseLabel;if(typeof module!=='undefined')module.exports={parseLabel};
})(typeof window!=='undefined'?window:globalThis);
