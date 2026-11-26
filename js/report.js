'use strict';
function showEndData(){
  $('modalBody').innerHTML = `
    <h2>S-au terminat cele 24 de luni de date</h2>
    <div class="note">Simularea s-a oprit la finalul anului 2. Valoarea finală a contului: <b>${usd(accValue())}</b>. Drawdown maxim: ${(state.maxDD*100).toFixed(1)}%.</div>
    <div class="btns">
      <button data-action="report" class="active">📊 Raport</button>
      <button data-action="close">Vezi graficele</button>
    </div>`;
  $('overlay').classList.add('show');
}
function closeModal(){ $('overlay').classList.remove('show'); }

/* ============ Raport de performanță ============ */
function seriesStats(arr){
  let peak = arr[0], mdd = 0;
  arr.forEach(v=>{ if (v>peak) peak=v; if (peak>0) mdd = Math.max(mdd, (peak-v)/peak); });
  const daily = [];
  for (let i=24;i<arr.length;i+=24) if (arr[i-24]>0) daily.push(arr[i]/arr[i-24]-1);
  let sharpe = null;
  if (daily.length >= 10){
    const m = daily.reduce((s,x)=>s+x,0)/daily.length;
    const sd = Math.sqrt(daily.reduce((s,x)=>s+(x-m)**2,0)/(daily.length-1));
    sharpe = sd>0? m/sd*Math.sqrt(365) : null;
  }
  return {ret: arr[arr.length-1]/arr[0]-1, mdd, sharpe};
}
const pctTxt = v => v==null? '—' : (v>=0?'+':'')+(v*100).toFixed(1)+'%';
// toate valorile raportului, ca rânduri [etichetă, text, clasă] — folosite și în fereastră, și în fișierul exportat
function reportData(){
  const S = seriesStats(state.hist);
  const cl = state.closed, wins = cl.filter(x=>x.pl>0), losses = cl.filter(x=>x.pl<=0);
  const gw = wins.reduce((s,x)=>s+x.pl,0), gl = -losses.reduce((s,x)=>s+x.pl,0);
  const fees = state.journal.reduce((s,j)=>s+j.fee,0);
  const funding = cl.reduce((s,x)=>s+(x.funding||0),0) + state.positions.reduce((s,p)=>s+p.funding,0);
  const num = v => v==null? '—' : (v===Infinity? '∞' : v.toFixed(2));
  const money = v => v==null? '—' : usd(v);
  const idx = COINS.reduce((s,_,ci)=>s + price(ci,state.t)/price(ci,0), 0)/COINS.length - 1;
  const bh = price(0,state.t)/price(0,0) - 1;
  const ud = v => v>=0? 'up' : 'down';
  return {
    day: Math.floor(state.t/24)+1,
    main: [
      ['Valoarea contului', usd(accValue())],
      ['Randament total', pctTxt(S.ret), ud(S.ret)],
      ['Drawdown maxim', pctTxt(-S.mdd), 'down'],
      ['Raport Sharpe (anualizat)', num(S.sharpe)],
      ['Tranzacții închise', String(cl.length)],
      ['Rată de câștig', cl.length? (wins.length/cl.length*100).toFixed(0)+'%' : '—'],
      ['Câștig mediu / tranzacție', money(wins.length? gw/wins.length : null)],
      ['Pierdere medie / tranzacție', money(losses.length? -gl/losses.length : null)],
      ['Profit factor', num(gl>0? gw/gl : (gw>0? Infinity : null))],
      ['Lichidări', String(cl.filter(x=>x.kind==='liq').length)],
      ['Comisioane plătite', money(fees)],
      ['Funding net plătit', money(funding)],
    ],
    bench: [
      ['Indicele pieței (20 monede, ponderi egale)', pctTxt(idx), ud(idx)],
      ['Buy & hold NOVA', pctTxt(bh), ud(bh)],
    ],
  };
}
const rowsHtml = rows => rows.map(([l,a,c])=>`<tr><td>${esc(l)}</td><td class="${c||''}">${esc(a)}</td></tr>`).join('');
function strategyHtml(){
  const filled = STRATEGY_FIELDS.filter(([k])=>strategy[k].trim());
  if (!filled.length) return '';
  return '<div class="note" style="margin-top:0">'+filled.map(([k,l])=>
    `<b>${esc(l)}:</b> ${esc(strategy[k]).replace(/\n/g,'<br>')}`).join('<br>')+'</div>';
}
function showReport(){
  const d = reportData();
  $('modalBody').innerHTML = `
    <h2>Raport de performanță — ziua ${d.day}</h2>
    ${strategyHtml() || '<div class="note warn" style="margin-top:0">Completează datele proiectului (📝 Proiect) — apar în raportul descărcat.</div>'}
    <table>${rowsHtml(d.main)}</table>
    <table>
      <tr><th>Repere de comparație (de la ziua 1)</th><th></th></tr>
      ${rowsHtml(d.bench)}
    </table>
    <div class="note">
      <b>Cum citești:</b> <i>Drawdown</i> = cea mai mare scădere de la un vârf. <i>Sharpe</i> = randament raportat la risc (peste 1 e bun, sub 0 înseamnă pierdere).
      <i>Profit factor</i> = câștiguri totale / pierderi totale (peste 1 = strategie profitabilă). Întrebarea-cheie pentru prezentare: <b>ai bătut piața, și cu ce risc?</b>
    </div>
    <div class="btns">
      <button data-action="export" class="active">⬇ Descarcă raportul</button>
      <button data-action="close">Închide</button>
    </div>`;
  $('overlay').classList.add('show');
}

// raport complet într-un singur fișier HTML (se poate deschide, printa sau atașa la proiect)
function exportReport(){
  const d = reportData(), chk = selfCheck();
  drawPChart();
  const img = $('pchart').toDataURL('image/png');
  const strat = STRATEGY_FIELDS.map(([k,l])=>
    `<tr><th>${esc(l)}</th><td>${strategy[k].trim()? esc(strategy[k]).replace(/\n/g,'<br>') : '<i>necompletat</i>'}</td></tr>`).join('');
  const journal = state.journal.map(j=>`<tr><td>${stamp(j.t)}</td><td>${esc(j.op)} ${esc(j.sym)}</td><td>${esc(j.reason)}</td>
    <td class="r">${j.qty? j.qty.toFixed(6) : '—'}</td><td class="r">${j.ci>=0 && j.px? fmtP(j.px,j.ci) : '—'}</td>
    <td class="r">${j.val? usd(j.val) : '—'}</td><td class="r">${usd(j.fee)}</td>
    <td class="r ${j.pl==null?'':j.pl>=0?'up':'down'}">${j.pl==null? '—' : sgnUsd(j.pl)}</td></tr>`).join('');
  const html = `<!DOCTYPE html><html lang="ro"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Raport — ${esc(strategy.student || 'simulator crypto')}</title>
<style>
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#1d2330;background:#fff;max-width:900px;margin:24px auto;padding:0 16px;font-size:14px;line-height:1.45}
h1{font-size:20px;margin:0 0 4px} h2{font-size:15px;margin:22px 0 8px;border-bottom:1px solid #dde2ea;padding-bottom:4px}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
th,td{padding:5px 8px;border-bottom:1px solid #e6e9ef;text-align:left;vertical-align:top}
th{color:#5c6478;font-weight:600;width:32%} .r{text-align:right;white-space:nowrap}
.up{color:#1a8a7f} .down{color:#d33b38} .muted{color:#5c6478;font-size:12px}
.ok{color:#1a8a7f;font-weight:600} .bad{color:#d33b38;font-weight:600}
.j th,.j td{font-size:12px;width:auto} img{width:100%;border:1px solid #e6e9ef;border-radius:6px;background:#fff}
@media print{body{margin:0}}
</style></head><body>
<h1>Raport de performanță — Simulator Crypto 12A</h1>
<div class="muted">Seed piață: <b>${esc(state.seed)}</b> · moment: ${stamp(state.t)} (ziua ${d.day}/730) · lumânare indicatori: ${tfLabel(tf)} ·
comision: ${state.feeRate? 'spot 0,1% / futures 0,05%' : '0%'} · generat: ${new Date().toLocaleString('ro-RO')}</div>
<h2>Proiect</h2><table>${strat}</table>
<h2>Rezultate</h2><table>${d.main.map(([l,a,c])=>`<tr><th>${esc(l)}</th><td class="${c||''}">${esc(a)}</td></tr>`).join('')}</table>
<h2>Repere de comparație (de la ziua 1)</h2><table>${d.bench.map(([l,a,c])=>`<tr><th>${esc(l)}</th><td class="${c||''}">${esc(a)}</td></tr>`).join('')}</table>
<h2>Valoarea contului în timp</h2><img src="${img}" alt="Graficul valorii contului"><div class="muted">Linia punctată = capitalul inițial de ${usd(START)}.</div>
<h2>Verificare internă</h2><div class="${chk.cls}">${esc(chk.text)}</div>
<div class="muted">Rezultatele au fost re-simulate din seed și din lista deciziilor. Verificarea oficială se face de profesor din fișierul de salvare (.json), cu butonul 🔍 Verifică.</div>
<h2>Jurnal de tranzacții (${state.journal.length})</h2>
<table class="j"><tr><th>Moment</th><th>Operație</th><th>Motiv</th><th class="r">Cantitate</th><th class="r">Preț</th><th class="r">Valoare</th><th class="r">Comision</th><th class="r">P/L</th></tr>${journal}</table>
</body></html>`;
  const name = ['raport', strategy.student, state.seed, 'ziua'+d.day].filter(Boolean).join('_').replace(/[^\w\-]+/g,'-');
  download(name+'.html', html, 'text/html');
}
function download(name, content, type){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content],{type}));
  a.download = name; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 5000);
}

/* ============ Datele proiectului ============ */
function showProject(){
  $('modalBody').innerHTML = `
    <h2>📝 Proiect</h2>
    <div class="note" style="margin-top:0">Completează înainte de primele tranzacții. Datele se păstrează în salvare și apar în raportul descărcat.</div>
    <div class="form">
      ${STRATEGY_FIELDS.map(([k,l])=> k==='student' || k==='theme'
        ? `<label for="pj_${k}">${l}</label><input id="pj_${k}" maxlength="200">`
        : `<label for="pj_${k}">${l}</label><textarea id="pj_${k}" maxlength="3000" rows="${k==='rules'?6:3}" placeholder="${k==='rules'? 'ex. 1) Cumpăr când RSI 14 (lumânare 4h) < 30. 2) Vând la +8% sau stop-loss la −4%. 3) Maxim 25% din cont într-o poziție.' : 'ex. O strategie de urmărire a trendului bate buy & hold pe piața crypto.'}"></textarea>`).join('')}
    </div>
    <div class="btns">
      <button data-action="saveProject" class="active">Salvează</button>
      <button data-action="close">Anulează</button>
    </div>`;
  STRATEGY_FIELDS.forEach(([k])=> $('pj_'+k).value = strategy[k]);
  $('overlay').classList.add('show');
  $('pj_student').focus();
}
function saveProject(){
  STRATEGY_FIELDS.forEach(([k])=> strategy[k] = $('pj_'+k).value.trim());
  syncUI(); saveLocal(); closeModal();
}
