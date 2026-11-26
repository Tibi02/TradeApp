'use strict';
/* ============ Salvare (automată în browser + fișier) ============ */
// Datele proiectului elevului (apar în fișierul de salvare și în raport). Rămân la „Restart".
const STRATEGY_FIELDS = [
  ['student',    'Numele elevului'],
  ['theme',      'Tema proiectului'],
  ['hypothesis', 'Ipoteza'],
  ['rules',      'Regulile strategiei'],
];
let strategy = {student:'', theme:'', hypothesis:'', rules:''};

// v4 = v3 + state.actions, state.feeRate, state.legacy, strategy, ui.tf
function snapshot(){
  return {v:4, seed:state.seed, savedAt:new Date().toISOString(), strategy,
    state:{...state, running:false, hist:state.hist.map(v=>Math.round(v*100)/100)},
    drawings, ui:{curCoin, range, chartMode, ind, osc, tradeMode, tf}};
}
function saveLocal(){
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot()));
        $('saveInfo').textContent = '✓ salvat automat ('+stamp(state.t)+')'; }
  catch(e){ $('saveInfo').textContent = '⚠ salvarea automată nu e disponibilă — folosește 💾'; }
}
// Fișierele de salvare circulă între elevi și profesor, deci le verificăm înainte de a le folosi:
// un fișier modificat de mână nu trebuie să poată strica simularea sau să injecteze HTML în pagină.
function validateSnapshot(o){
  const bad = what => { throw new Error('Fișier de salvare invalid ('+what+')'); };
  const num = (v, what) => { if (typeof v!=='number' || !Number.isFinite(v)) bad(what); return v; };
  const optNum = (v, what) => v==null? null : num(v, what);
  const int = (v, lo, hi, what) => { if (!Number.isInteger(v) || v<lo || v>hi) bad(what); return v; };
  const str = (v, what) => { if (typeof v!=='string') bad(what); return v; };
  const oneOf = (v, list, what) => { if (!list.includes(v)) bad(what); return v; };
  const arr = (v, what) => { if (!Array.isArray(v)) bad(what); return v; };

  if (!o || typeof o!=='object' || (o.v!==3 && o.v!==4) || typeof o.seed!=='string' || !o.state || typeof o.state!=='object') bad('format');
  const s = o.state, nC = COINS.length;
  if (o.v===3){
    // salvare veche: nu are istoricul deciziilor, deci nu poate fi verificată prin re-simulare
    s.actions = []; s.feeRate = 0.001;
    s.legacy = s.t>0 || (Array.isArray(s.journal) && s.journal.length>0);
  } else {
    if (!FEE_RATES.includes(s.feeRate)) bad('comision');
    s.legacy = s.legacy===true;
  }
  let prevT = 0;
  arr(s.actions, 'acțiuni').forEach(a=>{
    if (!a || typeof a!=='object') bad('acțiuni');
    oneOf(a.type, ['order','cancel','close','fee'], 'acțiuni');
    int(a.t, prevT, HOURS-1, 'acțiuni'); prevT = a.t;      // în ordine cronologică
  });
  if (prevT > s.t) bad('acțiuni');
  int(s.t, 0, HOURS-1, 't'); num(s.cash, 'cash'); num(s.peak, 'peak'); num(s.maxDD, 'maxDD');
  int(s.posSeq, 0, 1e9, 'posSeq'); int(s.ordSeq, 0, 1e9, 'ordSeq');
  if (!SPEEDS.includes(s.speed)) s.speed = 1;
  s.seed = o.seed; s.running = false; s.ended = !!s.ended;
  ['hold','cost'].forEach(k=>{
    if (!s[k] || typeof s[k]!=='object') bad(k);
    COINS.forEach(c=>{ if (num(s[k][c.sym], k) < 0) bad(k); });
  });
  arr(s.hist, 'hist').forEach(v=>num(v, 'hist'));
  if (!s.hist.length) bad('hist');
  arr(s.positions, 'positions').forEach(p=>{
    int(p.id, 0, 1e9, 'poziție'); int(p.ci, 0, nC-1, 'poziție'); oneOf(p.side, ['long','short'], 'poziție');
    int(p.t, 0, HOURS-1, 'poziție'); str(p.reason, 'poziție');
    ['lev','qty','entry','margin','margin0','best','funding','openFee'].forEach(k=>num(p[k], 'poziție'));
    ['sl','tp','trail'].forEach(k=> p[k] = optNum(p[k], 'poziție'));
  });
  arr(s.orders, 'orders').forEach(od=>{
    int(od.id, 0, 1e9, 'ordin'); int(od.ci, 0, nC-1, 'ordin'); oneOf(od.kind, ['buy','sell','long','short'], 'ordin');
    int(od.t, 0, HOURS-1, 'ordin'); str(od.reason, 'ordin'); num(od.limit, 'ordin');
    const need = od.kind==='buy'? ['amt','feeRate'] : od.kind==='sell'? ['qty','costPart','feeRate'] : ['margin','lev','fee'];
    need.forEach(k=>num(od[k], 'ordin'));
    if (od.kind==='long' || od.kind==='short') ['sl','tp','trail'].forEach(k=> od[k] = optNum(od[k], 'ordin'));
  });
  arr(s.closed, 'closed').forEach(c=>{ num(c.pl, 'closed'); str(c.kind, 'closed'); num(c.funding||0, 'closed'); });
  arr(s.journal, 'journal').forEach(j=>{
    int(j.t, 0, HOURS-1, 'jurnal'); int(j.ci, -1, nC-1, 'jurnal'); str(j.op, 'jurnal'); str(j.reason, 'jurnal');
    j.side = j.side==null? null : oneOf(j.side, ['buy','sell'], 'jurnal');
    j.sym = j.ci>=0? COINS[j.ci].sym : '—';
    ['qty','px','val','fee'].forEach(k=>num(j[k], 'jurnal'));
    j.pl = optNum(j.pl, 'jurnal');
  });

  const d = o.drawings && typeof o.drawings==='object'? o.drawings : {};
  const drw = {};
  Object.keys(d).forEach(k=>{
    const ci = +k; if (!Number.isInteger(ci) || ci<0 || ci>=nC || !Array.isArray(d[k])) return;
    drw[ci] = d[k].filter(x=> x && (x.type==='h'? Number.isFinite(x.p)
      : x.type==='t' && [x.i1,x.p1,x.i2,x.p2].every(Number.isFinite)));
  });

  const u = o.ui && typeof o.ui==='object'? o.ui : {};
  const ui = {
    curCoin: Number.isInteger(u.curCoin) && u.curCoin>=0 && u.curCoin<nC? u.curCoin : 0,
    range: RANGES.some(r=>r.h===u.range)? u.range : 168,
    chartMode: u.chartMode==='line'? 'line' : 'candle',
    osc: ['none','rsi','macd'].includes(u.osc)? u.osc : 'none',
    tradeMode: u.tradeMode==='fut'? 'fut' : 'spot',
    ind: {},
  };
  if (u.ind && typeof u.ind==='object') Object.keys(ind).forEach(k=>{ if (typeof u.ind[k]==='boolean') ui.ind[k] = u.ind[k]; });
  ui.tf = TFS.includes(u.tf)? u.tf : 1;
  const st = o.strategy && typeof o.strategy==='object'? o.strategy : {};
  const strat = {};
  STRATEGY_FIELDS.forEach(([k])=> strat[k] = typeof st[k]==='string'? st[k].slice(0, 3000) : '');
  return {v:o.v, seed:o.seed, savedAt: typeof o.savedAt==='string'? o.savedAt : null, state:s, drawings:drw, ui, strategy:strat};
}
function applySnapshot(raw){
  const o = validateSnapshot(raw);   // aruncă eroare înainte de a modifica ceva
  genMarket(o.seed);
  $('seed').value = o.seed;
  state = o.state;
  drawings = o.drawings;
  const u = o.ui;
  curCoin = u.curCoin; range = u.range; chartMode = u.chartMode; tf = u.tf; fitRange();
  strategy = o.strategy;
  Object.assign(ind, u.ind); osc = u.osc;
  newsShown = -1;
  syncUI(); setMode(u.tradeMode || 'spot');
  renderJournal(); renderAll();
}
function syncUI(){
  document.querySelectorAll('#coins button').forEach((b,i)=>b.classList.toggle('active', i===curCoin));
  $('tCoin').value = curCoin;
  document.querySelectorAll('#ranges button').forEach((b,i)=>{
    b.classList.toggle('active', RANGES[i].h===range);
    b.disabled = !rangeOk(RANGES[i].h);
    b.title = b.disabled? 'Nu se potrivește cu lumânarea de '+tfLabel(tf)+' (prea multe sau prea puține lumânări)' : '';
  });
  document.querySelectorAll('#tfs button').forEach((b,i)=>b.classList.toggle('active', TFS[i]===tf));
  $('tFee').value = String(state.feeRate);
  $('studentLbl').textContent = strategy.student? '· '+strategy.student : '';
  document.querySelectorAll('#speeds button').forEach((b,i)=>b.classList.toggle('active', SPEEDS[i]===state.speed));
  $('modeCandle').classList.toggle('active', chartMode==='candle'); $('modeLine').classList.toggle('active', chartMode==='line');
  document.querySelectorAll('[data-ind]').forEach(b=>b.classList.toggle('active', !!ind[b.dataset.ind]));
  document.querySelectorAll('[data-osc]').forEach(b=>b.classList.toggle('active', b.dataset.osc===osc));
}
