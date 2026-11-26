'use strict';
/* ============ Buclă timp ============ */
// O oră de simulare: ordine, poziții, valoarea contului. Folosită și de re-simulare (verify.js).
function stepHour(){
  state.t++;
  const changed = processHour(state.t);
  const v = accValue();
  state.hist.push(v);
  if (v>state.peak) state.peak=v;
  state.maxDD = Math.max(state.maxDD, (state.peak-v)/state.peak);
  if (state.t >= HOURS-1) state.ended = true;
  return changed;
}
// avansează n ore; se oprește la o știre relevantă dacă e bifată „Pauză la știri"
function advance(n){
  let jChanged = false, stopNews = null;
  while (n-- > 0 && state.t < HOURS-1){
    if (stepHour()) jChanged = true;
    if ($('autoPause').checked){
      for (let i=newsCount(state.t-1); i<newsCount(state.t); i++) if (newsRelevant(news[i])) stopNews = news[i];
      if (stopNews) break;
    }
  }
  return {jChanged, stopNews};
}
// întoarce true dacă simularea s-a oprit (final de date sau știre)
function afterAdvance(jChanged, stopNews){
  if (jChanged) renderJournal();
  if (state.t >= HOURS-1){ state.ended = true; pause(); renderAll(); saveLocal(); showEndData(); return true; }
  if (stopNews){
    pause();
    showAlert('⏸ Pauză — știre: '+(stopNews.ci>=0? COINS[stopNews.ci].sym+': ' : 'Toată piața: ')+stopNews.text+'  (apasă Start sau un buton de avans ca să continui)');
    renderAll(); saveLocal(); return true;
  }
  return false;
}
// butoanele +1h / +1 zi / +7 zile: avans exact, cu simularea oprită
function stepBy(hours){
  if (state.ended) return;
  pause(); showAlert('');
  const {jChanged, stopNews} = advance(hours);
  if (!afterAdvance(jChanged, stopNews)){ renderAll(); saveLocal(); }
}
let accT = 0, lastTs = 0, lastSave = 0;
function tick(ts){
  if (!state.running) return;
  if (!lastTs) lastTs = ts;
  // plafon 250 ms: după un tab inactiv nu „sare" mii de ore într-un singur cadru
  accT += Math.min(ts-lastTs, 250)/1000*state.speed; lastTs = ts;
  let steps = Math.floor(accT); accT -= steps;
  const {jChanged, stopNews} = advance(steps);
  if (afterAdvance(jChanged, stopNews)) return;
  renderAll();
  if (ts-lastSave > 2000){ saveLocal(); lastSave = ts; }
  requestAnimationFrame(tick);
}
function play(){ if(state.ended) return; showAlert(''); state.running=true; lastTs=0; $('btnPlay').textContent='⏸ Pauză'; requestAnimationFrame(tick); }
function pause(){ const was = state.running; state.running=false; $('btnPlay').textContent='▶ Start'; if (was) saveLocal(); }
function showAlert(s){ const el=$('alert'); el.textContent=s; el.style.display = s? 'block':'none'; }
