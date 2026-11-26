'use strict';
/* ============ Verificarea integrității unui fișier de salvare ============
   Piața e deterministă din seed, iar fișierul conține lista deciziilor (state.actions).
   Re-simulăm de la zero aceleași decizii și comparăm cu ce scrie în fișier:
   dacă cineva a modificat de mână cash-ul, prețurile, P/L-ul sau jurnalul, nu se mai potrivesc.
   Limită: dacă elevul modifică chiar deciziile (sau rulează piața înainte și apoi reia cu același seed),
   re-simularea rămâne consistentă — de aceea contează salvările intermediare predate la timp. */

// re-simulează deciziile pe piața generată în prezent (market trebuie să fie pentru `seed`)
function replay(seed, actions, endT){
  const saved = state;
  try {
    resetState(seed);
    let i = 0;
    for (let t=0; ; t++){
      if (t>0) stepHour();
      while (i<actions.length && actions[i].t===t){
        const a = actions[i], err = applyAction(a);
        if (err) return {ok:false, error:'Decizia nr. '+(i+1)+' ('+stamp(a.t)+') nu poate fi executată: '+err};
        i++;
      }
      if (t>=endT) break;
    }
    if (i<actions.length) return {ok:false, error:'Există decizii după momentul salvării.'};
    return {ok:true, sim:state, value:accValue()};
  } finally { state = saved; }
}

// diferențele dintre starea salvată și cea re-simulată (maxim câteva, pentru afișare)
function compareStates(s, r){
  const out = [], MAX = 8;
  const near = (a, b, abs=1e-6) => a===b || (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a-b) <= abs + 1e-7*Math.max(Math.abs(a),Math.abs(b)));
  const nul = (a, b) => (a==null && b==null) || near(a, b);
  const d = m => { if (out.length<MAX) out.push(m); };
  if (s.t!==r.t) d('momentul simulării');
  if (!near(s.cash, r.cash)) d('cash: în fișier '+usd(s.cash)+', re-simulat '+usd(r.cash));
  if (s.feeRate!==r.feeRate) d('comisionul');
  COINS.forEach(c=>{
    if (!near(s.hold[c.sym], r.hold[c.sym]) || !near(s.cost[c.sym], r.cost[c.sym])) d('deținerea de '+c.sym);
  });
  if (s.positions.length!==r.positions.length) d('numărul de poziții deschise ('+s.positions.length+' vs '+r.positions.length+')');
  else s.positions.forEach((p,i)=>{ const q = r.positions[i];
    if (p.id!==q.id || p.ci!==q.ci || p.side!==q.side || p.lev!==q.lev || ['qty','entry','margin','margin0','best','funding','openFee'].some(k=>!near(p[k],q[k]))
        || ['sl','tp','trail'].some(k=>!nul(p[k],q[k]))) d('poziția #'+p.id); });
  if (s.orders.length!==r.orders.length) d('numărul de ordine limită ('+s.orders.length+' vs '+r.orders.length+')');
  else s.orders.forEach((o,i)=>{ const q = r.orders[i];
    if (o.id!==q.id || o.kind!==q.kind || o.ci!==q.ci || !near(o.limit,q.limit)) d('ordinul #'+o.id); });
  if (s.journal.length!==r.journal.length) d('numărul de rânduri din jurnal ('+s.journal.length+' vs '+r.journal.length+')');
  else s.journal.forEach((j,i)=>{ const q = r.journal[i];
    if (j.t!==q.t || j.op!==q.op || j.ci!==q.ci || j.reason!==q.reason || ['qty','px','val','fee'].some(k=>!near(j[k],q[k])) || !nul(j.pl,q.pl))
      d('jurnalul, rândul '+(i+1)+' ('+stamp(j.t)+' '+j.op+')'); });
  if (s.closed.length!==r.closed.length || s.closed.some((c,i)=>!near(c.pl, r.closed[i].pl))) d('tranzacțiile închise (statistica de câștig)');
  if (s.hist.length!==r.hist.length) d('istoricul valorii contului');
  else { const k = s.hist.findIndex((v,i)=>!near(v, r.hist[i], 0.011)); if (k>=0) d('valoarea contului la '+stamp(k)); }
  if (!near(s.peak, r.peak, 0.011) || !near(s.maxDD, r.maxDD, 1e-6)) d('drawdown-ul maxim');
  return out;
}

// verifică un fișier deja validat; generează temporar piața lui dacă are alt seed
function verifySnapshot(o){
  const s = o.state;
  if (s.legacy) return {cls:'bad', text:'Salvare în format vechi (fără lista deciziilor) — nu poate fi verificată prin re-simulare.'};
  const other = o.seed!==state.seed;
  try {
    if (other) genMarket(o.seed);
    const r = replay(o.seed, s.actions, s.t);
    if (!r.ok) return {cls:'bad', text:'✗ '+r.error};
    const diffs = compareStates(s, r.sim);
    if (diffs.length) return {cls:'bad', text:'✗ Rezultatele din fișier NU corespund deciziilor. Diferențe la: '+diffs.join('; ')+'.', value:r.value};
    return {cls:'ok', text:'✓ Rezultatele corespund exact celor '+s.actions.length+' decizii înregistrate.', value:r.value};
  } finally { if (other) genMarket(state.seed); }
}
// verificarea stării curente (folosită în raportul exportat)
function selfCheck(){
  const o = {seed:state.seed, state:JSON.parse(JSON.stringify({...state, hist:state.hist.map(v=>Math.round(v*100)/100)}))};
  return verifySnapshot(o);
}
// salvarea intermediară trebuie să fie „începutul" celei finale: aceleași decizii, neschimbate
function compareCheckpoint(early, late){
  if (early.seed!==late.seed) return {cls:'bad', text:'✗ Salvarea intermediară are alt seed ('+early.seed+').'};
  if (early.state.legacy) return {cls:'bad', text:'Salvarea intermediară e în format vechi — nu poate fi comparată.'};
  const E = early.state, L = late.state;
  if (E.t > L.t) return {cls:'bad', text:'✗ Salvarea intermediară ('+stamp(E.t)+') e mai târzie decât cea finală ('+stamp(L.t)+').'};
  const k = E.actions.findIndex((a,i)=> JSON.stringify(a)!==JSON.stringify(L.actions[i]));
  if (k>=0) return {cls:'bad', text:'✗ Decizia nr. '+(k+1)+' ('+stamp(E.actions[k].t)+') diferă între cele două fișiere — istoricul a fost refăcut după salvarea intermediară.'};
  const late0 = L.actions.slice(E.actions.length).find(a=>a.t < E.t);
  if (late0) return {cls:'bad', text:'✗ Fișierul final conține decizii adăugate înapoi în timp ('+stamp(late0.t)+'), înainte de salvarea intermediară.'};
  return {cls:'ok', text:'✓ Cele '+E.actions.length+' decizii până la '+stamp(E.t)+' apar neschimbate în fișierul final.'};
}

/* ---- interfața (pentru profesor) ---- */
function showVerify(){
  $('modalBody').innerHTML = `
    <h2>🔍 Verificare fișier de salvare</h2>
    <div class="note" style="margin-top:0">Fișierul este re-simulat de la zero, din seed și din lista deciziilor elevului, iar rezultatele se compară cu cele din fișier. Simularea ta curentă nu se modifică.</div>
    <div class="form">
      <label for="vFinal">Fișierul elevului (.json)</label><input type="file" id="vFinal" accept=".json,application/json">
      <label for="vCheck">Salvare intermediară predată anterior (opțional)</label><input type="file" id="vCheck" accept=".json,application/json">
    </div>
    <div class="vres" id="vRes"></div>
    <div class="note">Limită: piața e aceeași pentru același seed, deci un elev poate „vedea viitorul" rulând simularea înainte și reluând-o. Verificarea nu poate detecta asta. Salvările intermediare predate la termen (verificate aici ca prefix al celei finale) și întrebările la prezentare rămân necesare.</div>
    <div class="btns">
      <button data-action="runVerify" class="active">Verifică</button>
      <button data-action="close">Închide</button>
    </div>`;
  $('overlay').classList.add('show');
}
const readJson = file => new Promise((res, rej)=>{
  const r = new FileReader();
  r.onload = ()=>{ try { res(JSON.parse(r.result)); } catch(e){ rej(new Error('nu e un fișier JSON valid')); } };
  r.onerror = ()=> rej(new Error('nu am putut citi fișierul'));
  r.readAsText(file);
});
async function runVerify(){
  const out = $('vRes'), fF = $('vFinal').files[0], fC = $('vCheck').files[0];
  if (!fF){ out.innerHTML = '<span class="bad">Alege fișierul elevului.</span>'; return; }
  pause();
  out.textContent = 'Se verifică…';
  await new Promise(r=>setTimeout(r, 20));   // lasă pagina să afișeze mesajul
  const html = [];
  try {
    const L = validateSnapshot(await readJson(fF));
    const st = L.strategy, s = L.state;
    html.push(`<b>${esc(st.student || 'Elev necompletat')}</b>${st.theme? ' — '+esc(st.theme) : ''}`);
    html.push(`<span class="muted">Seed ${esc(L.seed)} · moment ${stamp(s.t)} · ${s.actions.length} decizii · ${s.journal.length} rânduri în jurnal${L.savedAt? ' · salvat (declarat) '+esc(new Date(L.savedAt).toLocaleString('ro-RO')) : ''}</span>`);
    const v = verifySnapshot(L);
    html.push(`<span class="${v.cls}">${esc(v.text)}</span>`);
    if (v.value!=null) html.push('Valoarea contului (re-simulată): <b>'+usd(v.value)+'</b> ('+pctTxt(v.value/START-1)+')');
    if (fC){
      try {
        const E = validateSnapshot(await readJson(fC));
        const ve = verifySnapshot(E);
        html.push(`Salvarea intermediară (${stamp(E.state.t)}): <span class="${ve.cls}">${esc(ve.text)}</span>`);
        const c = compareCheckpoint(E, L);
        html.push(`<span class="${c.cls}">${esc(c.text)}</span>`);
      } catch(e){ html.push('<span class="bad">Salvarea intermediară: '+esc(e.message)+'</span>'); }
    }
  } catch(e){ html.push('<span class="bad">'+esc(e.message)+'</span>'); }
  out.innerHTML = html.join('<br>');
}
