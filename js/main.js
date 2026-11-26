'use strict';
/* ============ Control & inițializare ============ */
function restart(sameSeed){
  if (state && state.journal.length && !confirm('Începi de la zero? Progresul curent se pierde.\n(Dacă vrei să-l păstrezi, apasă Anulează și salvează-l întâi cu 💾 Salvează.)')) return;
  closeModal(); pause(); showAlert('');
  if (!sameSeed){ $('seed').value = 'piata-'+Math.random().toString(36).slice(2,8); }
  drawings = {}; setTool(null);
  const seed = $('seed').value.trim() || 'clasa12A';
  genMarket(seed);
  resetState(seed);
  setFee(+$('tFee').value);    // comisionul ales rămâne și în experimentul nou (înregistrat ca decizie la ora 0)
  newsShown = -1;
  syncUI(); renderJournal(); renderAll(); msg(''); saveLocal();
}
function setMode(m){
  tradeMode = m;
  $('tradePanel').classList.toggle('fut', m==='fut');
  $('mSpot').classList.toggle('active', m==='spot');
  $('mFut').classList.toggle('active', m==='fut');
  $('amtLbl').textContent = m==='fut'? 'Marjă (USD)' : 'Sumă (USD)';
  msg(''); updatePreview();
}
function setTool(t){
  tool = t; pending = null;
  $('toolH').classList.toggle('active', t==='h');
  $('toolT').classList.toggle('active', t==='t');
  $('chart').classList.toggle('drawing', !!t);
  $('ohlc').textContent = t==='h'? 'Click pe grafic pentru a trasa un nivel (suport / rezistență). Esc = anulează.'
                        : t==='t'? 'Click pe primul punct al liniei de trend. Esc = anulează.' : '';
}
function selectCoin(ci){ curCoin = ci; pending = null; $('tCoin').value = ci; syncUI(); renderAll(); }

$('btnPlay').onclick = ()=> state.running? pause() : play();
SPEEDS.forEach(s=>{
  const b = document.createElement('button');
  b.textContent = 'x'+s;
  b.onclick = ()=>{ state.speed=s; document.querySelectorAll('#speeds button').forEach(x=>x.classList.toggle('active', x===b)); };
  $('speeds').appendChild(b);
});
COINS.forEach((c,ci)=>{
  const b = document.createElement('button');
  b.textContent = c.sym; b.title = c.name;
  b.onclick = ()=> selectCoin(ci);
  $('coins').appendChild(b);
  const o = document.createElement('option'); o.value=ci; o.textContent = c.sym+' — '+c.name;
  $('tCoin').appendChild(o);
});
RANGES.forEach(r=>{
  const b = document.createElement('button');
  b.textContent = r.l;
  b.onclick = ()=>{ if (!rangeOk(r.h)) return; range=r.h; syncUI(); drawChart(); };
  $('ranges').appendChild(b);
});
TFS.forEach(g=>{
  const b = document.createElement('button');
  b.textContent = tfLabel(g);
  b.title = 'Lumânări de '+tfLabel(g)+' — indicatorii se calculează pe această durată';
  b.onclick = ()=>{ tf = g; fitRange(); syncUI(); drawChart(); saveLocal(); };
  $('tfs').appendChild(b);
});
document.querySelectorAll('#steps [data-step]').forEach(b=>{ b.onclick = ()=> stepBy(+b.dataset.step); });
$('modeCandle').onclick = ()=>{ chartMode='candle'; syncUI(); drawChart(); };
$('modeLine').onclick = ()=>{ chartMode='line'; syncUI(); drawChart(); };
document.querySelectorAll('[data-ind]').forEach(b=>{ b.onclick = ()=>{ ind[b.dataset.ind] = !ind[b.dataset.ind]; syncUI(); drawChart(); }; });
document.querySelectorAll('[data-osc]').forEach(b=>{ b.onclick = ()=>{ osc = b.dataset.osc; syncUI(); drawChart(); }; });
$('toolH').onclick = ()=> setTool(tool==='h'? null : 'h');
$('toolT').onclick = ()=> setTool(tool==='t'? null : 't');
$('toolClr').onclick = ()=>{ drawings[curCoin] = []; setTool(null); drawChart(); saveLocal(); };
document.addEventListener('keydown', e=>{ if (e.key==='Escape' && tool){ setTool(null); drawChart(); } });
$('chart').addEventListener('click', e=>{
  const m = $('chart')._m; if (!tool || !m) return;
  const rect = $('chart').getBoundingClientRect(), dpr = devicePixelRatio;
  const xp = (e.clientX-rect.left)*dpr, yp = (e.clientY-rect.top)*dpr;
  if (xp>m.plotW || yp>m.plotH) return;
  const p = m.lo + (m.plotH-yp)/m.plotH*(m.hi-m.lo);
  const idx = m.s0 + (xp/m.bw - 0.5)*m.group;
  const list = drawings[curCoin] || (drawings[curCoin] = []);
  if (tool==='h'){ list.push({type:'h', p}); setTool(null); saveLocal(); }
  else if (!pending){ pending = {i:idx, p}; $('ohlc').textContent = 'Acum click pe al doilea punct al liniei de trend.'; }
  else { list.push({type:'t', i1:pending.i, p1:pending.p, i2:idx, p2:p}); setTool(null); saveLocal(); }
  drawChart();
});
$('mSpot').onclick = ()=> setMode('spot');
$('mFut').onclick = ()=> setMode('fut');
$('tType').onchange = ()=>{ $('tradePanel').classList.toggle('limit', $('tType').value==='limit'); updatePreview(); };
[25,50,75,100].forEach(p=>{
  const b = document.createElement('button');
  b.textContent = p+'%';
  b.title = 'Procent din cash-ul disponibil';
  b.onclick = ()=>{
    const base = tradeMode==='fut'? state.cash/(1 + +$('tLev').value*futFee()) : state.cash;   // marjă + comision ≤ cash
    $('tAmt').value = (Math.floor(base*p)/100).toFixed(2);
    updatePreview();
  };
  $('pctBuy').appendChild(b);
});
{ // în spot: „Tot" = întreaga deținere din moneda selectată (pentru vânzare)
  const b = document.createElement('button');
  b.textContent = 'Tot'; b.className = 'spotonly'; b.title = 'Toată deținerea din moneda selectată (pentru vânzare)';
  b.onclick = ()=>{
    const ci = +$('tCoin').value, lim = parseFloat($('tLimit').value);
    const px = $('tType').value==='limit' && lim>0? lim : quote(ci,state.t).bid;
    $('tAmt').value = (Math.floor(state.hold[COINS[ci].sym]*px*100)/100).toFixed(2);
  };
  $('pctBuy').appendChild(b);
}
['tAmt','tLev','tFee','tLimit'].forEach(id=> $(id).addEventListener('input', updatePreview));
$('tFee').addEventListener('change', ()=>{ setFee(+$('tFee').value); updatePreview(); });
$('tCoin').addEventListener('change', ()=> selectCoin(+$('tCoin').value));
$('btnBuy').onclick = ()=>submit('buy');
$('btnSell').onclick = ()=>submit('sell');
$('btnLong').onclick = ()=>submit('long');
$('btnShort').onclick = ()=>submit('short');
// pointerdown: butoanele funcționează și când tabelul se redesenează la viteză mare
$('ptable').addEventListener('pointerdown', e=>{ const b = e.target.closest('[data-close]'); if (b) closeManual(+b.dataset.close); });
$('otable').addEventListener('pointerdown', e=>{ const b = e.target.closest('[data-cancel]'); if (b) cancelOrder(+b.dataset.cancel); });
$('newsFeed').addEventListener('click', e=>{ const it = e.target.closest('[data-ci]'); if (it && +it.dataset.ci>=0) selectCoin(+it.dataset.ci); });
$('btnReport').onclick = ()=>showReport();
$('btnRestart').onclick = ()=>restart(true);
$('btnNew').onclick = ()=>restart(false);
$('overlay').onclick = e=>{
  if (e.target===$('overlay')) return closeModal();
  const a = e.target.closest('[data-action]'); if (!a) return;
  const act = {report:showReport, close:closeModal, export:exportReport, saveProject, runVerify}[a.dataset.action];
  if (act) act();
};
$('btnProject').onclick = ()=> showProject();
$('btnVerify').onclick = ()=> showVerify();
$('btnSaveFile').onclick = ()=>{
  const name = ['simulator', strategy.student, state.seed, 'ziua'+(Math.floor(state.t/24)+1)].filter(Boolean).join('_').replace(/[^\w\-]+/g,'-');
  download(name+'.json', JSON.stringify(snapshot()), 'application/json');
};
$('btnLoadFile').onclick = ()=> $('fileIn').click();
$('fileIn').onchange = e=>{
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = ()=>{
    try { pause(); applySnapshot(JSON.parse(r.result)); saveLocal(); msg('Progres încărcat din fișier.'); }
    catch(err){ alert('Nu am putut încărca fișierul: '+err.message); }
    $('fileIn').value = '';
  };
  r.readAsText(f);
};
$('btnCSV').onclick = ()=>{
  const head = 'Moment;Operatie;Moneda;Motiv;Cantitate;Pret;Valoare;Comision;PL realizat\n';
  const rows = state.journal.map(j=>[stamp(j.t),j.op,j.sym,'"'+j.reason.replace(/"/g,'""')+'"',
    j.qty.toFixed(8),j.px.toFixed(8),j.val.toFixed(2),j.fee.toFixed(2),j.pl==null?'':j.pl.toFixed(2)].join(';')).join('\n');
  download('jurnal_tranzactii.csv', '\ufeff'+head+rows, 'text/csv');
};
// la hover: OHLC + volum, iar în tooltip tranzacțiile și știrile din lumânare
$('chart').addEventListener('mousemove', e=>{
  const m = $('chart')._m;
  if (!m || tool) return;
  const rect = $('chart').getBoundingClientRect();
  const k = Math.floor((e.clientX-rect.left)*devicePixelRatio / m.bw), b = m.bars[k];
  $('ohlc').textContent = b? `${stampAbs(b.t)}   O: ${fmtP(b.o,curCoin)}  H: ${fmtP(b.h,curCoin)}  L: ${fmtP(b.l,curCoin)}  C: ${fmtP(b.c,curCoin)}  Vol: $${fmtCompact.format(b.v)}` : '';
  const tip = $('tip'), nt = m.notes[k];
  if (b && nt){ tip.innerHTML = nt.join('<br>'); tip.style.display='block';
    tip.style.left = Math.min(e.clientX+14, innerWidth-tip.offsetWidth-8)+'px'; tip.style.top = (e.clientY+14)+'px'; }
  else tip.style.display='none';
});
$('chart').addEventListener('mouseleave', ()=>{ if (!tool) $('ohlc').textContent=''; $('tip').style.display='none'; });
window.addEventListener('resize', ()=>{ drawChart(); drawPChart(); });
window.addEventListener('beforeunload', ()=>{ if (state) saveLocal(); });

// pornire: continuă de unde a rămas elevul, dacă există o salvare în browser
(function boot(){
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch(e){}
  if (saved){
    try { applySnapshot(saved); $('saveInfo').textContent = '✓ progres restaurat ('+stamp(state.t)+')'; return; }
    catch(e){ console.warn(e); }
  }
  const seed = $('seed').value;
  genMarket(seed); resetState(seed); syncUI(); setMode('spot');
  renderJournal(); renderAll();
})();
