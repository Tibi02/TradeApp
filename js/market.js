'use strict';
let market = []; // per monedă: array de candele {o,h,l,c,v}, index 0 = începutul istoricului
let news = [];   // {t, ci (-1 = toată piața), kind, text}, sortate după t
function genMarket(seedStr){
  const TOTAL = HIST + HOURS, STEPS = TOTAL*4;
  const mkGauss = rng => ()=>{ let u=0,v=0; while(u===0)u=rng(); while(v===0)v=rng(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); };

  // 1) factorul comun al pieței crypto: regimuri bull/lateral/bear + șocuri sistemice
  const rngM = mulberry32(hashSeed(seedStr + ':MKT'));
  const gaussM = mkGauss(rngM);
  // volatilitate în clustere: perioade calme alternează cu perioade agitate
  const gaussV = mkGauss(mulberry32(hashSeed(seedStr + ':VOLA')));
  const drift = [0.000055, 0, -0.00007];   // pe sub-pas (4 sub-pași / oră)
  let regime = Math.floor(rngM()*3);
  const mkt = new Float64Array(STEPS), vm = new Float64Array(STEPS);
  const shocks = [], events = [];
  let lv = 0;
  for (let s=0;s<STEPS;s++){
    lv = 0.9995*lv + 0.02*gaussV();
    const m = Math.exp(lv - 0.4);              // E[m²] ≈ 1 → aceeași volatilitate medie
    vm[s] = m;
    if (rngM() < 1/1200) regime = Math.floor(rngM()*3);     // trendul pieței se schimbă ~la 12 zile
    let r = drift[regime] + 0.0021*m*gaussM();
    if (rngM() < 0.00012){ const sh = (rngM()-0.55)*0.18; r += sh; shocks.push({t:Math.floor(s/4)-HIST, r:sh}); }  // crash / rally sistemic
    mkt[s] = r;
  }

  // 2) fiecare monedă = beta × piață + mișcare proprie + șocuri proprii (știri)
  market = COINS.map((coin,ci)=>{
    const rng = mulberry32(hashSeed(seedStr + ':' + coin.sym));
    const gauss = mkGauss(rng);
    const gVol = mkGauss(mulberry32(hashSeed(seedStr + ':VOL:' + coin.sym)));
    const baseVol = 3e7 * Math.pow(0.004/coin.vol, 1.5);
    let p = coin.p0;
    const candles = new Array(TOTAL);
    for (let t=0;t<TOTAL;t++){
      const o = p; let hi = p, lo = p;
      for (let s=0;s<4;s++){
        const k = t*4+s;
        p *= Math.exp(coin.beta*mkt[k] + coin.vol*0.26*Math.sqrt(vm[k])*gauss());
        if (rng() < 0.0002){ const f = (rng()-0.45)*coin.jump*2; p *= 1+f; if (Math.abs(f)>=0.03) events.push({t:t-HIST, ci, r:f}); }
        if (p < coin.p0*0.02) p = coin.p0*0.02;
        if (p>hi) hi=p; if (p<lo) lo=p;
      }
      const rangeN = (hi-lo)/o/(coin.vol*2);
      const v = baseVol*(0.4 + rangeN)*Math.exp(0.35*gVol() - 0.06);
      candles[t] = {o, h:hi, l:lo, c:p, v};
    }
    return candles;
  });
  news = buildNews(seedStr, events, shocks);
}
