'use strict';
/* ============ Microstructură: spread, comisioane, futures ============ */
const MMR = 0.005;                                           // marja de menținere: 0,5% din valoarea poziției
const spreadOf = ci => Math.max(0.0002, COINS[ci].vol*0.12); // monedele mici/volatile au spread mai mare
function quote(ci, t){ const m = price(ci,t), h = spreadOf(ci)/2; return {mid:m, bid:m*(1-h), ask:m*(1+h)}; }
// comisionul face parte din starea simulării (nu se citește din pagină), ca re-simularea să fie identică
const FEE_RATES = [0.001, 0];
const spotFee = ()=> state.feeRate;
const futFee  = ()=> state.feeRate/2;
const pnlAt = (p, px)=> p.side==='long'? p.qty*(px-p.entry) : p.qty*(p.entry-px);
function liqPrice(p){
  return p.side==='long'
    ? (p.qty*p.entry - p.margin)/(p.qty*(1-MMR))
    : (p.margin + p.qty*p.entry)/(p.qty*(1+MMR));
}
const trailStop = p => !p.trail? null : p.side==='long'? p.best*(1-p.trail) : p.best*(1+p.trail);
const posEquity = (p, t)=> Math.max(0, p.margin + pnlAt(p, price(p.ci,t)));
function fundingRate(ci, t){
  const r = price(ci,t)/price(ci,t-72) - 1;
  return Math.max(-0.0005, Math.min(0.001, 0.0001 + r*0.002));
}
function lockedValue(o, t){
  if (o.kind==='buy') return o.amt;
  if (o.kind==='sell') return o.qty*price(o.ci,t);
  return o.margin + o.fee;
}
function accValue(){
  const t = state.t;
  let v = state.cash;
  COINS.forEach((c,ci)=> v += state.hold[c.sym]*price(ci, t));
  state.positions.forEach(p=> v += posEquity(p, t));
  state.orders.forEach(o=> v += lockedValue(o, t));
  return v;
}

/* ============ Plasarea ordinelor ============ */
function riskError(side, entry, margin, lev, sl, tp, trail, ci){
  const liq = liqPrice({side, qty:margin*lev/entry, entry, margin});
  const f = v => fmtP(v, ci);
  if (trail!=null && !(trail>0 && trail<0.5)) return 'Trailing stop-ul trebuie să fie între 0 și 50%.';
  if (side==='long'){
    if (sl && sl>=entry) return 'La un LONG, stop-loss-ul trebuie să fie SUB prețul de intrare ('+f(entry)+').';
    if (tp && tp<=entry) return 'La un LONG, take-profit-ul trebuie să fie PESTE prețul de intrare ('+f(entry)+').';
    if (sl && sl<=liq) return 'Stop-loss-ul e sub prețul de lichidare ('+f(liq)+') — ai fi lichidat înainte. Redu levierul sau ridică stop-loss-ul.';
    if (trail && entry*(1-trail)<=liq) return 'Trailing stop-ul de '+(trail*100)+'% e mai larg decât distanța până la lichidare ('+((1-liq/entry)*100).toFixed(1)+'%). Redu levierul sau trailing-ul.';
  } else {
    if (sl && sl<=entry) return 'La un SHORT, stop-loss-ul trebuie să fie PESTE prețul de intrare ('+f(entry)+').';
    if (tp && tp>=entry) return 'La un SHORT, take-profit-ul trebuie să fie SUB prețul de intrare ('+f(entry)+').';
    if (sl && sl>=liq) return 'Stop-loss-ul e peste prețul de lichidare ('+f(liq)+') — ai fi lichidat înainte. Redu levierul sau coboară stop-loss-ul.';
    if (trail && entry*(1+trail)>=liq) return 'Trailing stop-ul de '+(trail*100)+'% e mai larg decât distanța până la lichidare ('+((liq/entry-1)*100).toFixed(1)+'%). Redu levierul sau trailing-ul.';
  }
  return null;
}
/* Fiecare decizie a elevului este o „acțiune": {type, t, ...}. Acțiunile reușite se păstrează în
   state.actions, astfel încât rezultatul să poată fi re-simulat și verificat (vezi verify.js).
   Funcțiile do* nu citesc nimic din pagină: primesc acțiunea și întorc un mesaj de eroare sau null. */
const LEVS = [1,2,3,5,10,20,50];
const REASON_MIN = 5;
function reasonError(r){
  return typeof r==='string' && r.trim().length>=REASON_MIN? null
    : 'Scrie motivul deciziei (minim '+REASON_MIN+' caractere) — înainte de a o lua.';
}
function readReason(){
  const r = $('tReason').value.trim(), err = reasonError(r);
  if (err){ msg(err, true); $('tReason').focus(); return null; }
  return r;
}
function record(a){ state.actions.push({...a, t:state.t}); }

function submit(kind){
  const num = id => { const v = $(id).value.trim(); return v===''? null : parseFloat(v); };
  const isFut = kind==='long' || kind==='short';
  const a = {type:'order', kind, ci:+$('tCoin').value, isLimit:$('tType').value==='limit',
             limit:num('tLimit'), amt:num('tAmt'), reason:$('tReason').value.trim()};
  if (isFut){
    a.lev = +$('tLev').value; a.sl = num('tSL') || null; a.tp = num('tTP') || null;
    const tr = num('tTrail'); a.trail = tr==null? null : tr/100;
  }
  const err = doOrder(a);
  if (err){ msg(err, true); if (err===reasonError('')) $('tReason').focus(); return; }
  record(a);
  ['tAmt','tReason','tSL','tTP','tTrail','tLimit'].forEach(id=>$(id).value='');
  msg(''); afterAction();
}
function doOrder(a){
  if (state.ended) return 'S-au terminat datele de piață — repornește simularea.';
  const {kind, ci, isLimit, limit, amt, reason} = a;
  if (!['buy','sell','long','short'].includes(kind) || !Number.isInteger(ci) || ci<0 || ci>=COINS.length) return 'Ordin invalid.';
  const rErr = reasonError(reason); if (rErr) return rErr;
  const coin = COINS[ci], q = quote(ci, state.t);
  if (isLimit && !(limit>0)) return 'Introdu prețul limită.';
  if (!(amt>0)) return kind==='long'||kind==='short'? 'Introdu marja (suma din cash pe care o blochezi în poziție).' : 'Introdu o sumă în USD.';

  if (kind==='buy'){
    if (amt > state.cash + 1e-9) return 'Cash insuficient ('+usd(state.cash)+').';
    if (isLimit){
      if (limit >= q.ask) return 'Un ordin limită de cumpărare se pune SUB prețul actual (ask '+fmtP(q.ask,ci)+'). Ca să cumperi acum, alege „La piață".';
      state.cash -= amt;
      addOrder({kind, ci, limit, amt, feeRate:spotFee(), reason});
    } else {
      const fee = amt*spotFee(), net = amt-fee, qty = net/q.ask;      // cumperi la ASK
      state.cash -= amt; state.hold[coin.sym] += qty; state.cost[coin.sym] += amt;
      log({op:'Cumpărare', side:'buy', ci, qty, px:q.ask, val:net, fee, reason});
    }
  } else if (kind==='sell'){
    const held = state.hold[coin.sym];
    if (!(held>0)) return 'Nu deții '+coin.sym+'.';
    // suma rotunjită la cenți (ex. butonul „Tot") = toată deținerea, ca să nu rămână „praf"
    const sellQty = px => amt >= held*px - 0.01? held : Math.min(amt/px, held);
    if (isLimit){
      if (limit <= q.bid) return 'Un ordin limită de vânzare se pune PESTE prețul actual (bid '+fmtP(q.bid,ci)+'). Ca să vinzi acum, alege „La piață".';
      if (amt > held*limit + 0.01) return 'Nu deții suficient '+coin.sym+' (la prețul limită ar valora '+usd(held*limit)+').';
      const qty = sellQty(limit), costPart = state.cost[coin.sym]*(qty/held);
      state.hold[coin.sym] -= qty; state.cost[coin.sym] -= costPart;
      if (state.hold[coin.sym] <= 1e-12){ state.hold[coin.sym]=0; state.cost[coin.sym]=0; }
      addOrder({kind, ci, limit, qty, costPart, feeRate:spotFee(), reason});
    } else {
      if (amt > held*q.bid + 0.01) return 'Nu deții suficient '+coin.sym+' ('+usd(held*q.bid)+').';
      spotSell(ci, sellQty(q.bid), q.bid, spotFee(), reason, 'Vânzare');
    }
  } else {  // long / short
    const {lev, sl, tp, trail} = a, margin = amt;
    if (!LEVS.includes(lev)) return 'Levier invalid.';
    if ([sl, tp, trail].some(v=> v!=null && typeof v!=='number')) return 'Valori SL / TP / trailing invalide.';
    if (isLimit){
      if (kind==='long' && limit>=q.ask) return 'Un LONG limită se pune SUB prețul actual (ask '+fmtP(q.ask,ci)+'). Ca să intri acum, alege „La piață".';
      if (kind==='short' && limit<=q.bid) return 'Un SHORT limită se pune PESTE prețul actual (bid '+fmtP(q.bid,ci)+'). Ca să intri acum, alege „La piață".';
    }
    const entry = isLimit? limit : (kind==='long'? q.ask : q.bid);
    const fee = margin*lev*futFee();
    if (margin+fee > state.cash + 1e-9) return 'Cash insuficient: ai nevoie de '+usd(margin+fee)+' (marjă + comision), ai '+usd(state.cash)+'.';
    const err = riskError(kind, entry, margin, lev, sl, tp, trail, ci);
    if (err) return err;
    state.cash -= margin+fee;
    const spec = {kind, ci, limit, margin, lev, fee, sl, tp, trail, reason};
    if (isLimit) addOrder(spec); else openPosition(spec, entry, false);
  }
  return null;
}
function doFee(a){
  if (!FEE_RATES.includes(a.rate)) return 'Comision invalid.';
  state.feeRate = a.rate; return null;
}
function setFee(rate){
  if (rate===state.feeRate) return;
  const a = {type:'fee', rate};
  if (!doFee(a)){ record(a); saveLocal(); }
}
function spotSell(ci, qty, px, feeRate, reason, op, costPart){
  const sym = COINS[ci].sym;
  const gross = qty*px, fee = gross*feeRate;
  if (costPart==null){
    costPart = state.cost[sym]*(qty/state.hold[sym]);
    state.hold[sym] -= qty; state.cost[sym] -= costPart;
    if (state.hold[sym] <= 1e-12){ state.hold[sym]=0; state.cost[sym]=0; }
  }
  const pl = gross - fee - costPart;
  state.cash += gross - fee;
  log({op, side:'sell', ci, qty, px, val:gross, fee, pl, reason});
  state.closed.push({pl, kind:'spot', funding:0});
}
function openPosition(s, entry, fromLimit){
  const p = {id:++state.posSeq, ci:s.ci, side:s.kind, lev:s.lev, qty:s.margin*s.lev/entry, entry,
             margin:s.margin, margin0:s.margin, sl:s.sl, tp:s.tp, trail:s.trail, best:entry,
             t:state.t, reason:s.reason, funding:0, openFee:s.fee};
  state.positions.push(p);
  log({op:'Deschide '+p.side.toUpperCase()+' '+p.lev+'x'+(fromLimit?' (limită)':''), side:p.side==='long'?'buy':'sell',
       ci:p.ci, qty:p.qty, px:entry, val:p.qty*entry, fee:s.fee, reason:s.reason});
  return p;
}
const orderLabel = o => o.kind==='buy'? 'CUMPĂRARE' : o.kind==='sell'? 'VÂNZARE' : o.kind.toUpperCase()+' '+o.lev+'x';
function addOrder(o){
  o.id = ++state.ordSeq; o.t = state.t;
  state.orders.push(o);
  log({op:'Ordin limită '+orderLabel(o), ci:o.ci, qty:o.qty||0, px:o.limit, val:lockedValue(o,state.t), fee:0, reason:o.reason});
}
function cancelOrder(id){
  const reason = readReason(); if (reason==null) return;
  const a = {type:'cancel', id, reason};
  const err = doCancel(a); if (err){ msg(err, true); return; }
  record(a); $('tReason').value=''; msg(''); afterAction();
}
function doCancel(a){
  const o = state.orders.find(x=>x.id===a.id); if (!o) return 'Ordinul nu mai există.';
  const rErr = reasonError(a.reason); if (rErr) return rErr;
  const sym = COINS[o.ci].sym;
  if (o.kind==='buy') state.cash += o.amt;
  else if (o.kind==='sell'){ state.hold[sym] += o.qty; state.cost[sym] += o.costPart; }
  else state.cash += o.margin + o.fee;
  state.orders = state.orders.filter(x=>x!==o);
  log({op:'Anulat ordin '+orderLabel(o), ci:o.ci, px:o.limit, reason:a.reason});
  return null;
}
function closePos(p, px, kind, reason){
  const notional = p.qty*px;
  const fee = kind==='liq'? 0 : notional*futFee();
  const back = kind==='liq'? 0 : Math.max(0, p.margin + pnlAt(p,px) - fee);
  const pl = back - p.margin0 - p.openFee;      // include comisioanele și funding-ul
  state.cash += back;
  state.positions = state.positions.filter(x=>x!==p);
  const names = {manual:'Închide', sl:'Stop-loss', tp:'Take-profit', trail:'Trailing stop', liq:'LICHIDARE'};
  const auto = {sl:'Stop-loss atins', tp:'Take-profit atins', trail:'Trailing stop atins', liq:'Marja s-a epuizat — poziție lichidată'};
  const fnote = p.funding? ' · funding '+sgnUsd(-p.funding) : '';
  log({op:names[kind]+' '+p.side.toUpperCase()+' '+p.lev+'x', side:p.side==='long'?'sell':'buy', ci:p.ci, qty:p.qty, px,
       val:notional, fee, pl, reason:(reason || auto[kind] || '—')+fnote});
  state.closed.push({pl, kind, funding:p.funding});
}
function closeManual(id){
  const reason = readReason(); if (reason==null) return;
  const a = {type:'close', id, reason};
  const err = doClose(a); if (err){ msg(err, true); return; }
  record(a); $('tReason').value=''; msg(''); afterAction();
}
function doClose(a){
  const p = state.positions.find(x=>x.id===a.id); if (!p) return 'Poziția nu mai există.';
  const rErr = reasonError(a.reason); if (rErr) return rErr;
  const q = quote(p.ci, state.t);
  closePos(p, p.side==='long'? q.bid : q.ask, 'manual', a.reason);
  return null;
}
function applyAction(a){
  if (!a || typeof a!=='object') return 'Acțiune invalidă.';
  if (a.type==='order')  return doOrder(a);
  if (a.type==='cancel') return doCancel(a);
  if (a.type==='close')  return doClose(a);
  if (a.type==='fee')    return doFee(a);
  return 'Tip de acțiune necunoscut.';
}

/* ============ Ce se întâmplă în fiecare oră ============ */
function processHour(t){
  let changed = false;
  // 1) ordine limită: cumpărarea se execută când ASK-ul coboară la limită, vânzarea când BID-ul urcă la ea
  //    (aceeași regulă ca la plasare, unde limita se compară cu ask / bid, nu cu prețul de mijloc)
  for (const o of state.orders.slice()){
    const c = market[o.ci][t+HIST], h = spreadOf(o.ci)/2;
    const isBuy = o.kind==='buy' || o.kind==='long';
    if (isBuy? c.l*(1+h) > o.limit : c.h*(1-h) < o.limit) continue;
    state.orders = state.orders.filter(x=>x!==o);
    const sym = COINS[o.ci].sym;
    if (o.kind==='buy'){
      const fee = o.amt*o.feeRate, qty = (o.amt-fee)/o.limit;
      state.hold[sym] += qty; state.cost[sym] += o.amt;
      log({op:'Cumpărare (limită)', side:'buy', ci:o.ci, qty, px:o.limit, val:o.amt-fee, fee, reason:o.reason});
    } else if (o.kind==='sell'){
      spotSell(o.ci, o.qty, o.limit, o.feeRate, o.reason, 'Vânzare (limită)', o.costPart);
    } else openPosition(o, o.limit, true);
    changed = true;
  }
  // 2) poziții futures: funding, stop-loss / trailing, lichidare, take-profit
  for (const p of state.positions.slice()){
    if (p.t===t) continue;   // deschisă chiar în ora asta
    const c = market[p.ci][t+HIST], h = spreadOf(p.ci)/2;
    if (t%8===0){
      const pay = p.qty*c.c*fundingRate(p.ci,t);
      if (p.side==='long'){ p.margin -= pay; p.funding += pay; } else { p.margin += pay; p.funding -= pay; }
    }
    const liq = liqPrice(p), ts = trailStop(p);
    // ordine pesimistă: dacă în aceeași oră s-ar atinge și stop-ul și TP-ul, se consideră stop-ul
    if (p.side==='long'){
      let stop = p.sl||0, sk = 'sl';
      if (ts!=null && ts>stop){ stop = ts; sk = 'trail'; }
      if (stop && c.l<=stop && stop>liq){ closePos(p, Math.min(stop,c.o)*(1-h), sk); changed=true; }
      else if (c.l<=liq){ closePos(p, liq, 'liq'); changed=true; }
      else if (p.tp && c.h*(1-h)>=p.tp){ closePos(p, p.tp, 'tp'); changed=true; }   // long se închide la BID
      else if (p.trail) p.best = Math.max(p.best, c.h);
    } else {
      let stop = p.sl||Infinity, sk = 'sl';
      if (ts!=null && ts<stop){ stop = ts; sk = 'trail'; }
      if (stop<Infinity && c.h>=stop && stop<liq){ closePos(p, Math.max(stop,c.o)*(1+h), sk); changed=true; }
      else if (c.h>=liq){ closePos(p, liq, 'liq'); changed=true; }
      else if (p.tp && c.l*(1+h)<=p.tp){ closePos(p, p.tp, 'tp'); changed=true; }   // short se închide la ASK
      else if (p.trail) p.best = Math.min(p.best, c.l);
    }
  }
  return changed;
}

function log(e){
  state.journal.push({t:state.t, op:e.op, side:e.side||null,
    ci: e.ci==null? -1 : e.ci, sym: e.ci>=0? COINS[e.ci].sym : '—',
    reason: e.reason || '—', qty:e.qty||0, px:e.px||0, val:e.val||0, fee:e.fee||0, pl:e.pl});
}
function msg(s, warn){ const el=$('tMsg'); el.textContent=s; el.className='note'+(warn?' warn':''); }
function afterAction(){ renderJournal(); renderAll(); saveLocal(); }
