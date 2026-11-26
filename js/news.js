'use strict';
/* ============ Știri ============ */
const NEWS_T = {
  pos: ['{name} anunță un parteneriat cu un mare procesator de plăți',
        'Un exchange important listează {sym} — volum record în primele ore',
        'Upgrade-ul rețelei {name} a fost lansat cu succes',
        'Un fond de investiții raportează achiziții masive de {sym}',
        'Numărul de utilizatori activi pe {name} atinge un nou maxim',
        'Auditul de securitate al {name} se încheie fără probleme'],
  neg: ['Vulnerabilitate de securitate descoperită în contractele {name}',
        'Un exchange suspendă depunerile și retragerile de {sym}',
        'Echipa {name} amână lansarea promisă',
        'Un portofel uriaș mută {sym} pe un exchange — temeri de vânzare masivă',
        'Autoritățile investighează proiectul {name}',
        'Rețeaua {name} a fost oprită câteva ore din cauza unei erori'],
  sched:['{sym}: votul comunității pentru upgrade-ul rețelei are loc în {zi}',
        '{sym}: rezultatul auditului de securitate va fi publicat în {zi}',
        '{sym}: deblocarea unui lot mare de tokeni este programată pentru {zi}',
        '{name} anunță o conferință de presă pentru {zi}'],
  rumor:['Zvon: {sym} ar putea fi listat pe un exchange mare',
        'Zvon: fondatorii {name} ar fi vândut o parte din tokeni',
        'Pe rețelele sociale circulă speculații despre un parteneriat {name}',
        'Influencerii promovează intens {sym} — „următoarea rachetă"',
        'Zvon nedovedit: probleme tehnice la {name}'],
  mpos: ['Banca centrală semnalează scăderea dobânzilor — activele riscante cresc',
        'Aprobat un nou fond ETF pe crypto — intrări mari de capital',
        'O mare companie de retail anunță că acceptă plăți în crypto',
        'Inflația scade mai repede decât se aștepta — piețele reacționează pozitiv'],
  mneg: ['Un exchange mare intră în insolvență — panică în piață',
        'Autoritățile anunță reglementări stricte pentru crypto',
        'Banca centrală crește dobânda neașteptat — vânzări pe toate piețele',
        'Un stablecoin important își pierde paritatea cu dolarul'],
};
const dayName = t => { const d = Math.floor(t/24)+1; return 'ziua '+(d>0? d : d-1); };
function buildNews(seedStr, events, shocks){
  const rng = mulberry32(hashSeed(seedStr + ':NEWS'));
  const pick = a => a[Math.floor(rng()*a.length)];
  const fill = (tpl, ci, zi) => tpl.replace(/\{sym\}/g, ci>=0? COINS[ci].sym : '')
    .replace(/\{name\}/g, ci>=0? COINS[ci].name.split(' (')[0] : '').replace(/\{zi\}/g, zi||'');
  const out = [];
  events.forEach(e=>{
    out.push({t:e.t, ci:e.ci, kind:'event', text:fill(pick(e.r>0? NEWS_T.pos : NEWS_T.neg), e.ci)});
    // unele evenimente mari sunt anunțate dinainte — dar fără direcție
    if (Math.abs(e.r)>=0.05 && rng()<0.35){
      const lead = 24 + Math.floor(rng()*96);
      out.push({t:e.t-lead, ci:e.ci, kind:'sched', text:fill(pick(NEWS_T.sched), e.ci, dayName(e.t))});
    }
  });
  shocks.forEach(s=>{ if (Math.abs(s.r)>=0.02) out.push({t:s.t, ci:-1, kind:'macro', text:pick(s.r>0? NEWS_T.mpos : NEWS_T.mneg)}); });
  // zgomot: zvonuri și anunțuri după care nu se întâmplă nimic special
  COINS.forEach((c,ci)=>{
    for (let t=-HIST; t<HOURS; t++){
      if (rng() < 1/(24*60)) out.push({t, ci, kind:'rumor', text:fill(pick(NEWS_T.rumor), ci)});
      if (rng() < 1/(24*150)) out.push({t, ci, kind:'sched', text:fill(pick(NEWS_T.sched), ci, dayName(t+24+Math.floor(rng()*96)))});
    }
  });
  return out.filter(n=>n.t>=-HIST && n.t<HOURS).sort((a,b)=>a.t-b.t);
}
// câte știri au apărut până la ora t inclusiv (căutare binară)
function newsCount(t){ let lo=0, hi=news.length; while(lo<hi){ const m=(lo+hi)>>1; if (news[m].t<=t) lo=m+1; else hi=m; } return lo; }
function newsRelevant(n){
  if (n.ci<0 || n.ci===curCoin) return true;
  const sym = COINS[n.ci].sym;
  return state.hold[sym]>0 || state.positions.some(p=>p.ci===n.ci) || state.orders.some(o=>o.ci===n.ci);
}
