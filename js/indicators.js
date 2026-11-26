'use strict';
/* ============ Indicatori tehnici ============ */
function sma(a, n){
  const out = new Array(a.length).fill(null); let s = 0;
  for (let i=0;i<a.length;i++){ s += a[i]; if (i>=n) s -= a[i-n]; if (i>=n-1) out[i] = s/n; }
  return out;
}
function ema(a, n){
  const out = new Array(a.length).fill(null), k = 2/(n+1); let e = null, seen = 0;
  for (let i=0;i<a.length;i++){ const v=a[i]; if (v==null) continue; e = e==null? v : v*k + e*(1-k); if (++seen>=n) out[i]=e; }
  return out;
}
function stdev(a, n, m){
  return a.map((_,i)=>{ if (m[i]==null) return null; let s=0; for (let j=i-n+1;j<=i;j++) s += (a[j]-m[i])**2; return Math.sqrt(s/n); });
}
function rsi(a, n=14){
  const out = new Array(a.length).fill(null); let g=0, l=0;
  for (let i=1;i<a.length;i++){
    const d = a[i]-a[i-1], up = Math.max(d,0), dn = Math.max(-d,0);
    if (i<=n){ g+=up; l+=dn; if (i===n){ g/=n; l/=n; out[i] = l===0? 100 : 100-100/(1+g/l); } }
    else { g = (g*(n-1)+up)/n; l = (l*(n-1)+dn)/n; out[i] = l===0? 100 : 100-100/(1+g/l); }
  }
  return out;
}

let ind = {ma20:false, ma50:false, ma200:false, bb:false, vol:true, trades:true, news:true}, osc = 'none';
const IND_COL = {ma20:'#f0b429', ma50:'#ab7df8', ma200:'#e57373', bb:'#4f8cff'};
// Durata unei lumânări e aleasă de elev și NU se schimbă cu intervalul afișat: altfel RSI / MA / MACD
// s-ar calcula pe alte date la fiecare zoom și experimentele n-ar fi comparabile.
const TFS = [1,4,12,24,168];
let tf = 1;
const MAX_BARS = 1100, MIN_BARS = 6;     // câte lumânări are sens să afișăm
const rangeOk = (h, g=tf) => h/g <= MAX_BARS && h/g >= MIN_BARS;
// cel mai apropiat interval afișat compatibil cu durata lumânării
function fitRange(){
  if (rangeOk(range)) return;
  const ok = RANGES.filter(r=>rangeOk(r.h));
  if (ok.length) range = ok.reduce((b,r)=> Math.abs(Math.log(r.h/range)) < Math.abs(Math.log(b.h/range))? r : b).h;
}
const tfLabel = g => g<24? g+'h' : g===168? '1 săpt.' : (g/24)+'z';
let tool = null, pending = null, drawings = {};
