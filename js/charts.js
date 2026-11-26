'use strict';
/* ============ Grafic preț ============ */
function drawChart(){
  const cv = $('chart'), ctx = cv.getContext('2d'), dpr = devicePixelRatio;
  const W = cv.width = cv.clientWidth*dpr, H = cv.height = 360*dpr;
  const padR = 64*dpr, padB = 20*dpr;
  const plotW = W-padR, plotH = H-padB;
  ctx.clearRect(0,0,W,H);

  const last = state.t + HIST;
  const n = Math.min(range, last+1);
  const group = tf;
  const first = Math.floor((last+1-n)/group)*group;
  const from = Math.max(0, first - 210*group);
  const src = market[curCoin], all = [];
  for (let i=from; i<=last; i+=group){
    const end = Math.min(i+group-1, last);
    let h=-Infinity, l=Infinity, v=0;
    for (let j=i;j<=end;j++){ if(src[j].h>h)h=src[j].h; if(src[j].l<l)l=src[j].l; v+=src[j].v; }
    all.push({o:src[i].o, h, l, c:src[end].c, v, t:i});
  }
  const k0 = Math.max(0, all.findIndex(b=>b.t>=first));
  const closes = all.map(b=>b.c);
  const I = {};
  if (ind.ma20 || ind.bb) I.ma20 = sma(closes,20);
  if (ind.ma50) I.ma50 = sma(closes,50);
  if (ind.ma200) I.ma200 = sma(closes,200);
  if (ind.bb){ const sd = stdev(closes,20,I.ma20); I.bbU = I.ma20.map((m,i)=>m==null?null:m+2*sd[i]); I.bbL = I.ma20.map((m,i)=>m==null?null:m-2*sd[i]); }
  const bars = all.slice(k0);
  const D = {}; Object.keys(I).forEach(k=> D[k] = I[k].slice(k0));

  let lo=Infinity, hi=-Infinity;
  bars.forEach((b,i)=>{ if(b.l<lo)lo=b.l; if(b.h>hi)hi=b.h;
    if (ind.bb && D.bbU[i]!=null){ hi=Math.max(hi,D.bbU[i]); lo=Math.min(lo,D.bbL[i]); } });
  const pad=(hi-lo)*0.08||1; lo-=pad; hi+=pad;
  const y = v => plotH - (v-lo)/(hi-lo)*plotH;
  const bw = plotW/bars.length;
  const X = i => i*bw+bw/2;
  const s0 = bars[0].t;
  const XI = idx => ((idx-s0)/group + 0.5)*bw;
  const barOf = absIdx => Math.floor((absIdx - s0)/group);   // în ce lumânare afișată cade o oră
  const notes = {};   // texte pentru tooltip, pe lumânare
  const addNote = (k, html)=>{ (notes[k] = notes[k]||[]).push(html); };

  ctx.font = (11*dpr)+'px -apple-system,sans-serif';
  ctx.fillStyle = '#8b93a7'; ctx.strokeStyle = '#232b3a'; ctx.lineWidth=1;
  const fmtAxis = v => v>=1000? Math.round(v).toLocaleString('en-US') : v.toFixed(COINS[curCoin].dec+2);
  for (let g=0; g<=4; g++){
    const v = lo + (hi-lo)*g/4, yy = y(v);
    ctx.beginPath(); ctx.moveTo(0,yy); ctx.lineTo(plotW,yy); ctx.stroke();
    ctx.fillText(fmtAxis(v), plotW+6*dpr, yy+4*dpr);
  }
  ctx.fillStyle = '#5c6478';
  const lblStep = Math.max(1, Math.floor(bars.length/6));
  for (let i=0;i<bars.length;i+=lblStep) ctx.fillText(dayLbl(bars[i].t), i*bw, H-6*dpr);
  // separator: începutul simulării (ziua 1)
  if (HIST>=s0){ const xs = XI(HIST)-bw/2; if (xs>0 && xs<plotW){ ctx.strokeStyle='#3a4458'; ctx.setLineDash([2*dpr,4*dpr]); ctx.beginPath(); ctx.moveTo(xs,0); ctx.lineTo(xs,plotH); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle='#5c6478'; ctx.fillText('start', xs+4*dpr, plotH-6*dpr); } }

  ctx.save(); ctx.beginPath(); ctx.rect(0,0,plotW,plotH); ctx.clip();
  const cw = Math.max(1, Math.min(bw*0.65, 14*dpr));

  if (ind.vol){
    const maxV = Math.max(...bars.map(b=>b.v)), vh = plotH*0.18;
    bars.forEach((b,i)=>{ const hh = b.v/maxV*vh;
      ctx.fillStyle = b.c>=b.o? 'rgba(38,166,154,.30)' : 'rgba(239,83,80,.30)';
      ctx.fillRect(X(i)-cw/2, plotH-hh, cw, hh); });
  }
  const series = (arr, color, width=1.5, dash=null)=>{
    ctx.strokeStyle=color; ctx.lineWidth=width*dpr; if (dash) ctx.setLineDash(dash.map(d=>d*dpr));
    ctx.beginPath(); let on=false;
    arr.forEach((v,i)=>{ if (v==null){ on=false; return; } on? ctx.lineTo(X(i),y(v)) : ctx.moveTo(X(i),y(v)); on=true; });
    ctx.stroke(); ctx.setLineDash([]);
  };
  if (ind.bb){
    ctx.fillStyle = 'rgba(79,140,255,0.07)'; ctx.beginPath(); let started=false, lastI=-1;
    D.bbU.forEach((v,i)=>{ if (v==null) return; started? ctx.lineTo(X(i),y(v)) : ctx.moveTo(X(i),y(v)); started=true; lastI=i; });
    for (let i=lastI;i>=0;i--){ if (D.bbL[i]==null) break; ctx.lineTo(X(i),y(D.bbL[i])); }
    ctx.closePath(); ctx.fill();
    series(D.bbU,'rgba(79,140,255,.7)',1); series(D.bbL,'rgba(79,140,255,.7)',1);
    series(D.ma20,'rgba(79,140,255,.5)',1,[4,3]);
  }

  if (chartMode==='line'){
    ctx.strokeStyle = '#4f8cff'; ctx.lineWidth = 2*dpr;
    ctx.beginPath();
    bars.forEach((b,i)=>{ i? ctx.lineTo(X(i),y(b.c)) : ctx.moveTo(X(i),y(b.c)); });
    ctx.stroke();
    ctx.lineTo(X(bars.length-1), plotH); ctx.lineTo(X(0), plotH); ctx.closePath();
    ctx.fillStyle = 'rgba(79,140,255,0.08)'; ctx.fill();
  } else {
    bars.forEach((b,i)=>{
      const x = X(i), up = b.c>=b.o;
      ctx.strokeStyle = ctx.fillStyle = up? '#26a69a' : '#ef5350';
      ctx.lineWidth = Math.max(1, dpr);
      ctx.beginPath(); ctx.moveTo(x, y(b.h)); ctx.lineTo(x, y(b.l)); ctx.stroke();
      const yo=y(b.o), yc=y(b.c);
      ctx.fillRect(x-cw/2, Math.min(yo,yc), cw, Math.max(Math.abs(yc-yo), dpr));
    });
  }
  ['ma20','ma50','ma200'].forEach(k=>{ if (ind[k]) series(D[k], IND_COL[k], 1.5); });

  // desene: niveluri și linii de trend
  (drawings[curCoin]||[]).forEach(d=>{
    if (d.type==='h'){
      ctx.strokeStyle='#c9d1e0'; ctx.lineWidth=1.2*dpr;
      ctx.beginPath(); ctx.moveTo(0,y(d.p)); ctx.lineTo(plotW,y(d.p)); ctx.stroke();
    } else {
      const x1=XI(d.i1), y1=y(d.p1), x2=XI(d.i2), y2=y(d.p2);
      ctx.strokeStyle='#4fc3f7'; ctx.lineWidth=1.5*dpr;
      ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
      if (x2!==x1){ const xe = x2>x1? plotW : 0, ye = y1+(y2-y1)*(xe-x1)/(x2-x1);
        ctx.setLineDash([4*dpr,4*dpr]); ctx.beginPath(); ctx.moveTo(x2,y2); ctx.lineTo(xe,ye); ctx.stroke(); ctx.setLineDash([]); }
    }
  });
  if (pending){ ctx.fillStyle='#4fc3f7'; ctx.beginPath(); ctx.arc(XI(pending.i), y(pending.p), 4*dpr, 0, 7); ctx.fill(); }

  // linii pentru poziții și ordine pe moneda afișată
  const tags = [];
  const hline = (v,color,dash,label)=>{
    ctx.strokeStyle=color; ctx.lineWidth=1.2*dpr; ctx.setLineDash(dash.map(d=>d*dpr));
    ctx.beginPath(); ctx.moveTo(0,y(v)); ctx.lineTo(plotW,y(v)); ctx.stroke(); ctx.setLineDash([]);
    tags.push({v,color,label});
  };
  state.positions.filter(p=>p.ci===curCoin).forEach(p=>{
    hline(p.entry, p.side==='long'? '#26a69a' : '#ef5350', [6,3], p.side.toUpperCase()+' '+p.lev+'x');
    if (p.sl) hline(p.sl, '#ef5350', [2,3], 'SL');
    if (p.tp) hline(p.tp, '#26a69a', [2,3], 'TP');
    const ts = trailStop(p); if (ts) hline(ts, '#ef9a9a', [1,3], 'TRAIL');
    const lq = liqPrice(p); if (lq>0) hline(lq, '#f0b429', [2,3], 'LICH.');
  });
  state.orders.filter(o=>o.ci===curCoin).forEach(o=> hline(o.limit, '#8b93a7', [6,4], 'LIMIT '+orderLabel(o)));

  // știri pe grafic: romburi sus (galben = moneda, gri = toată piața)
  if (ind.news){
    for (let i=newsCount(s0-HIST-1); i<news.length && news[i].t<=state.t; i++){
      const nn = news[i]; if (nn.ci!==curCoin && nn.ci!==-1) continue;
      const k = barOf(nn.t+HIST); if (k<0 || k>=bars.length) continue;
      const x = X(k), yy = 26*dpr, r = 4*dpr;
      ctx.fillStyle = nn.ci===-1? '#8b93a7' : '#f0b429';
      ctx.beginPath(); ctx.moveTo(x,yy-r); ctx.lineTo(x+r,yy); ctx.lineTo(x,yy+r); ctx.lineTo(x-r,yy); ctx.closePath(); ctx.fill();
      addNote(k, (nn.ci===-1? '🌐 ' : '📰 ')+esc(nn.text));
    }
  }
  // puncte pentru tranzacții: verde = cumpărare, roșu = vânzare
  if (ind.trades){
    state.journal.forEach(j=>{
      if (j.ci!==curCoin || !j.side) return;
      const k = barOf(j.t+HIST); if (k<0 || k>=bars.length) return;
      const x = X(k), yy = y(j.px);
      ctx.beginPath(); ctx.arc(x, yy, 5*dpr, 0, Math.PI*2);
      ctx.fillStyle = j.side==='buy'? '#26a69a' : '#ef5350'; ctx.fill();
      ctx.lineWidth = 1.5*dpr; ctx.strokeStyle = '#ffffff'; ctx.stroke();
      addNote(k, `<span class="${j.side==='buy'?'up':'down'}">● ${esc(j.op)}</span> @ ${fmtP(j.px,curCoin)}${j.pl!=null? ' · <span class="'+(j.pl>=0?'up':'down')+'">'+sgnUsd(j.pl)+'</span>' : ''}`);
    });
  }

  const cp = price(curCoin, state.t), yy = y(cp);
  ctx.strokeStyle = '#8b93a7'; ctx.setLineDash([4*dpr,4*dpr]);
  ctx.beginPath(); ctx.moveTo(0,yy); ctx.lineTo(plotW,yy); ctx.stroke(); ctx.setLineDash([]);
  tags.forEach(tg=>{ const ty=y(tg.v); if (ty<8*dpr||ty>plotH) return;
    const w = ctx.measureText(tg.label).width+8*dpr;
    ctx.fillStyle=tg.color; ctx.fillRect(4*dpr, ty-8*dpr, w, 15*dpr);
    ctx.fillStyle='#0e1117'; ctx.fillText(tg.label, 8*dpr, ty+4*dpr); });
  let lx = 6*dpr;
  [['ma20','MA20'],['ma50','MA50'],['ma200','MA200']].forEach(([k,l])=>{
    if (!ind[k]) return; const v = D[k][D[k].length-1];
    const t = l+' '+(v==null? '—' : fmtAxis(v));
    ctx.fillStyle = IND_COL[k]; ctx.fillText(t, lx, 14*dpr); lx += ctx.measureText(t).width + 12*dpr;
  });
  if (ind.bb){ ctx.fillStyle = IND_COL.bb; ctx.fillText('BB(20,2)', lx, 14*dpr); }
  ctx.restore();
  if (yy>0 && yy<plotH){
    ctx.fillStyle='#4f8cff'; ctx.fillRect(plotW+2*dpr, yy-8*dpr, padR-4*dpr, 16*dpr);
    ctx.fillStyle='#fff'; ctx.fillText(fmtAxis(cp), plotW+6*dpr, yy+4*dpr);
  }
  cv._m = {bars, bw, lo, hi, plotH, plotW, group, s0, notes};
  drawOsc(closes, k0, bw);
}

function drawOsc(closes, k0, bw){
  const cv = $('osc');
  cv.style.display = osc==='none'? 'none' : 'block';
  if (osc==='none') return;
  const ctx = cv.getContext('2d'), dpr = devicePixelRatio;
  const W = cv.width = cv.clientWidth*dpr, H = cv.height = 90*dpr, padR = 64*dpr, plotW = W-padR;
  ctx.clearRect(0,0,W,H);
  ctx.font = (11*dpr)+'px -apple-system,sans-serif';
  const X = i => i*bw+bw/2;
  const line = (arr, y, color)=>{ ctx.strokeStyle=color; ctx.lineWidth=1.5*dpr; ctx.beginPath(); let on=false;
    arr.forEach((v,i)=>{ if (v==null){on=false;return;} on? ctx.lineTo(X(i),y(v)) : ctx.moveTo(X(i),y(v)); on=true; }); ctx.stroke(); };
  ctx.strokeStyle='#2a3344'; ctx.strokeRect(0.5,0.5,plotW-1,H-1);
  if (osc==='rsi'){
    const r = rsi(closes,14).slice(k0);
    const y = v => 3*dpr + (1-v/100)*(H-6*dpr);
    ctx.fillStyle='rgba(171,125,248,0.07)'; ctx.fillRect(0,y(70),plotW,y(30)-y(70));
    ctx.strokeStyle='#3a4458'; ctx.setLineDash([3*dpr,3*dpr]);
    [70,50,30].forEach(v=>{ ctx.beginPath(); ctx.moveTo(0,y(v)); ctx.lineTo(plotW,y(v)); ctx.stroke(); });
    ctx.setLineDash([]);
    ctx.fillStyle='#8b93a7'; [70,30].forEach(v=>ctx.fillText(v, plotW+6*dpr, y(v)+4*dpr));
    line(r, y, '#ab7df8');
    const lv = r[r.length-1];
    ctx.fillStyle='#ab7df8';
    ctx.fillText('RSI 14 · '+tfLabel(tf)+': '+(lv==null?'—':lv.toFixed(1))+(lv>70?'  (supracumpărat)':lv<30?'  (supravândut)':''), 6*dpr, 13*dpr);
  } else {
    const e12 = ema(closes,12), e26 = ema(closes,26);
    const m = e12.map((v,i)=> v==null||e26[i]==null? null : v-e26[i]);
    const s = ema(m,9);
    const hg = m.map((v,i)=> v==null||s[i]==null? null : v-s[i]);
    const M = m.slice(k0), S = s.slice(k0), HG = hg.slice(k0);
    let mx = 0; [...M,...S,...HG].forEach(v=>{ if (v!=null) mx=Math.max(mx,Math.abs(v)); }); mx = mx||1;
    const y = v => H/2 - v/mx*(H/2-6*dpr);
    ctx.strokeStyle='#3a4458'; ctx.beginPath(); ctx.moveTo(0,H/2); ctx.lineTo(plotW,H/2); ctx.stroke();
    const cw = Math.max(1, Math.min(bw*0.65, 14*dpr));
    HG.forEach((v,i)=>{ if (v==null) return; ctx.fillStyle = v>=0? 'rgba(38,166,154,.5)' : 'rgba(239,83,80,.5)';
      ctx.fillRect(X(i)-cw/2, Math.min(y(v),H/2), cw, Math.abs(y(v)-H/2)); });
    line(M, y, '#4f8cff'); line(S, y, '#f0b429');
    ctx.fillStyle='#8b93a7'; const lbl = 'MACD (12,26,9) · '+tfLabel(tf)+'   ';
    ctx.fillText(lbl, 6*dpr, 13*dpr); let lx2 = 6*dpr + ctx.measureText(lbl).width;
    ctx.fillStyle='#4f8cff'; ctx.fillText('MACD', lx2, 13*dpr); lx2 += ctx.measureText('MACD  ').width;
    ctx.fillStyle='#f0b429'; ctx.fillText('semnal', lx2, 13*dpr);
  }
}

/* ============ Grafic portofoliu ============ */
function drawPChart(){
  const cv = $('pchart'), ctx = cv.getContext('2d'), dpr = devicePixelRatio;
  const W = cv.width = cv.clientWidth*dpr, H = cv.height = 110*dpr;
  ctx.clearRect(0,0,W,H);
  const hs = state.hist, n = hs.length;
  const step = Math.max(1, Math.floor(n/600));
  let lo=Infinity, hi=-Infinity;
  for (let i=0;i<n;i+=step){ lo=Math.min(lo,hs[i]); hi=Math.max(hi,hs[i]); }
  lo=Math.min(lo,hs[n-1],START*0.95); hi=Math.max(hi,hs[n-1],START*1.05);
  const pad=(hi-lo)*0.08; lo-=pad; hi+=pad;
  const y=v=>H-(v-lo)/(hi-lo)*H, x=i=>i/(n-1||1)*W;
  ctx.strokeStyle='#3a4458'; ctx.setLineDash([3*dpr,5*dpr]);
  ctx.beginPath(); ctx.moveTo(0,y(START)); ctx.lineTo(W,y(START)); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle='#4f8cff'; ctx.lineWidth=1.5*dpr; ctx.beginPath();
  for (let i=0;i<n;i+=step) i===0? ctx.moveTo(x(i),y(hs[i])) : ctx.lineTo(x(i),y(hs[i]));
  ctx.lineTo(x(n-1), y(hs[n-1])); ctx.stroke();
}
