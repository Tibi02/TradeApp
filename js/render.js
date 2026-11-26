'use strict';
/* ============ Randare UI ============ */
function renderAccount(){
  const t = state.t, val = accValue(), pl = val-START;
  $('sVal').textContent = usd(val);
  $('sCash').textContent = usd(state.cash);
  const el = $('sPL');
  el.textContent = sgnUsd(pl)+' ('+(pl/START*100).toFixed(2)+'%)';
  el.className = pl>=0?'up':'down';
  const locked = state.orders.reduce((s,o)=>s+lockedValue(o,t),0);
  $('sLocked').textContent = locked>0? 'Blocat în ordine limită: '+usd(locked) : '';
  const spot = COINS.map((coin,ci)=>{
    const q = state.hold[coin.sym]; if (q<=0) return '';
    const mk = price(ci,t), avg = state.cost[coin.sym]/q, r = mk/avg-1;
    return `${coin.sym}: ${fmtQty(q,ci)} ≈ ${usd(q*mk)} <span class="${r>=0?'up':'down'}">(${r>=0?'+':''}${(r*100).toFixed(1)}%)</span>`;
  }).filter(Boolean);
  const fut = state.positions.map(x=>{
    const eq = posEquity(x,t), r = eq/x.margin0-1;
    return `<span class="tag ${x.side}">${x.side.toUpperCase()} ${x.lev}x</span> ${COINS[x.ci].sym} ≈ ${usd(eq)} <span class="${r>=0?'up':'down'}">(${r>=0?'+':''}${(r*100).toFixed(1)}%)</span>`;
  });
  $('sHold').innerHTML = [...spot, ...fut].join('<br>') || 'Fără poziții deschise';
  $('ddinfo').textContent = 'Drawdown max: '+(state.maxDD*100).toFixed(1)+'%';
}
function renderHeader(){
  $('day').textContent = Math.floor(state.t/24)+1;
  $('hour').textContent = String(state.t%24).padStart(2,'0');
  const cp = price(curCoin, state.t);
  $('price').textContent = fmtP(cp, curCoin);
  const ref = price(curCoin, state.t-24);
  const ch = (cp-ref)/ref*100;
  const el = $('chg');
  el.textContent = (ch>=0?'+':'')+ch.toFixed(2)+'% (24h)';
  el.className = 'pricechg '+(ch>=0?'up':'down');
}
let tradeMode = 'spot';
function renderQuote(){
  const ci = +$('tCoin').value, q = quote(ci, state.t);
  $('qBid').textContent = fmtP(q.bid, ci);
  $('qAsk').textContent = fmtP(q.ask, ci);
  $('qSpr').textContent = (spreadOf(ci)*100).toFixed(2)+'%';
  updatePreview();
}
function updatePreview(){
  if (tradeMode!=='fut') return;
  const ci = +$('tCoin').value, lev = +$('tLev').value, m = parseFloat($('tAmt').value), q = quote(ci, state.t);
  const limit = $('tType').value==='limit'? parseFloat($('tLimit').value) : NaN;
  const fr = fundingRate(ci, state.t);
  const fundTxt = `Funding acum: ${(fr*100).toFixed(4)}% / 8h (${fr>=0? 'long-urile plătesc short-urilor' : 'short-urile plătesc long-urilor'})`;
  if (!(m>0)){ $('fPrev').innerHTML = 'Marja = banii tăi blocați în poziție. Valoarea poziției = marjă × leverage.<br>'+fundTxt; return; }
  const nn = m*lev, fee = nn*futFee();
  const eL = limit>0? limit : q.ask, eS = limit>0? limit : q.bid;
  const liqL = eL*(1-1/lev)/(1-MMR), liqS = eS*(1+1/lev)/(1+MMR);
  $('fPrev').innerHTML = `Valoare poziție: <b>${usd(nn)}</b> · comision deschidere ${usd(fee)}<br>
    Lichidare LONG ≈ ${liqL>0? fmtP(liqL,ci)+' <span class="warn">(−'+((1-liqL/eL)*100).toFixed(1)+'%)</span>' : '— (la 1x nu poți fi lichidat)'}<br>
    Lichidare SHORT ≈ ${fmtP(liqS,ci)} <span class="warn">(+${((liqS/eS-1)*100).toFixed(1)}%)</span><br>${fundTxt}`;
}
function renderPositions(){
  $('ptable').querySelector('tbody').innerHTML = state.positions.map(p=>{
    const ci = p.ci, mk = price(ci,state.t), pnl = p.margin - p.margin0 + pnlAt(p,mk), roe = pnl/p.margin0*100, liq = liqPrice(p), ts = trailStop(p);
    return `<tr><td>${stamp(p.t)}</td>
      <td><span class="tag ${p.side}">${p.side.toUpperCase()} ${p.lev}x</span> ${COINS[ci].sym}</td>
      <td class="muted reason">${esc(p.reason)}</td>
      <td>${usd(p.qty*mk)}</td><td>${fmtP(p.entry,ci)}</td><td>${fmtP(mk,ci)}</td>
      <td class="warn">${liq>0? fmtP(liq,ci) : '—'}</td>
      <td>${p.sl? fmtP(p.sl,ci) : '—'} / ${p.tp? fmtP(p.tp,ci) : '—'}${ts? '<br><span class="muted">trailing '+(p.trail*100).toFixed(1)+'% → '+fmtP(ts,ci)+'</span>' : ''}</td>
      <td class="${p.funding>0?'down':'up'}">${p.funding? sgnUsd(-p.funding) : '—'}</td>
      <td class="${pnl>=0?'up':'down'}">${sgnUsd(pnl)} (${roe.toFixed(1)}%)</td>
      <td><button class="closebtn" data-close="${p.id}">Închide</button></td></tr>`;
  }).join('');
  $('pempty').style.display = state.positions.length? 'none' : 'block';
  $('otable').querySelector('tbody').innerHTML = state.orders.map(o=>{
    const ci = o.ci, mk = price(ci,state.t), dist = (o.limit/mk-1)*100;
    const isBuy = o.kind==='buy' || o.kind==='long';
    const det = o.kind==='buy'? 'cumpără de '+usd(o.amt) : o.kind==='sell'? 'vinde '+fmtQty(o.qty,ci)+' '+COINS[ci].sym
      : 'marjă '+usd(o.margin)+(o.sl?' · SL '+fmtP(o.sl,ci):'')+(o.tp?' · TP '+fmtP(o.tp,ci):'')+(o.trail?' · trailing '+(o.trail*100).toFixed(1)+'%':'');
    return `<tr><td>${stamp(o.t)}</td>
      <td><span class="tag ${isBuy?'buy':'sell'}">${orderLabel(o)}</span> ${COINS[ci].sym}</td>
      <td class="muted reason">${esc(o.reason)}</td><td class="muted">${det}</td>
      <td>${fmtP(o.limit,ci)}</td><td>${fmtP(mk,ci)}</td><td>${(dist>=0?'+':'')+dist.toFixed(2)}%</td>
      <td>${usd(lockedValue(o,state.t))}</td>
      <td><button class="closebtn" data-cancel="${o.id}">Anulează</button></td></tr>`;
  }).join('');
  $('oempty').style.display = state.orders.length? 'none' : 'block';
  const cl = state.closed;
  if (cl.length){
    const w = cl.filter(x=>x.pl>0).length, tot = cl.reduce((s,x)=>s+x.pl,0), lq = cl.filter(x=>x.kind==='liq').length;
    $('posStats').innerHTML = `Tranzacții închise: ${cl.length} · câștigătoare: ${(w/cl.length*100).toFixed(0)}% · P/L realizat: <span class="${tot>=0?'up':'down'}">${sgnUsd(tot)}</span>${lq? ' · <span class="warn">lichidări: '+lq+'</span>':''}`;
  } else $('posStats').textContent = '';
}
function renderJournal(){
  $('jtable').querySelector('tbody').innerHTML = state.journal.slice().reverse().map(j=>{
    const cls = j.pl!=null? (j.pl>=0?'up':'down') : j.side==='buy'? 'up' : j.side==='sell'? 'down' : 'muted';
    return `<tr><td>${stamp(j.t)}</td><td class="${cls}">${j.side? '● ' : ''}${esc(j.op)} ${esc(j.sym)}</td>
     <td class="muted reason">${esc(j.reason)}</td><td>${j.qty? j.qty.toFixed(6) : '—'}</td>
     <td>${j.ci>=0 && j.px? fmtP(j.px,j.ci) : '—'}</td><td>${j.val? usd(j.val) : '—'}</td><td>${usd(j.fee)}</td>
     <td class="${j.pl==null?'muted':j.pl>=0?'up':'down'}">${j.pl==null? '—' : sgnUsd(j.pl)}</td></tr>`;
  }).join('');
  $('jempty').style.display = state.journal.length? 'none':'block';
}
let newsShown = -1;
function renderNews(){
  const cnt = newsCount(state.t);
  if (cnt===newsShown) return;
  newsShown = cnt;
  const items = news.slice(Math.max(0,cnt-60), cnt).reverse();
  const icon = {event:'📰', sched:'📅', rumor:'💬', macro:'🌐'};
  $('newsFeed').innerHTML = items.map(nn=>`
    <div class="item ${nn.t>state.t-24?'fresh':''}" data-ci="${nn.ci}">
      <div class="when">${stamp(nn.t)} · ${nn.ci>=0? '<span class="tag coin">'+COINS[nn.ci].sym+'</span>' : '<span class="tag mkt">PIAȚA</span>'}</div>
      <div class="${nn.kind==='rumor'?'rumor':''}">${icon[nn.kind]} ${esc(nn.text)}</div>
    </div>`).join('') || '<div class="note">Nicio știre încă.</div>';
}
function renderAll(){ renderHeader(); renderAccount(); renderQuote(); renderPositions(); renderNews(); drawChart(); drawPChart(); }
