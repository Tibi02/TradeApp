'use strict';
/* ============ Stare simulare ============ */
let state;
function resetState(seed){
  state = {
    seed,
    t: 0,
    running: false,
    speed: state? state.speed : 1,
    cash: START,
    hold: Object.fromEntries(COINS.map(c=>[c.sym,0])),
    cost: Object.fromEntries(COINS.map(c=>[c.sym,0])),   // cost total de achiziție (pentru prețul mediu)
    positions: [], posSeq: 0,
    orders: [], ordSeq: 0,
    closed: [],        // tranzacții închise: {pl, kind, funding}
    journal: [],
    actions: [],       // deciziile elevului, în ordine — pentru verificarea prin re-simulare
    feeRate: 0.001,    // comision spot (futures = jumătate); se schimbă doar prin acțiunea „fee"
    legacy: false,     // true = salvare veche (v3), fără istoric de acțiuni
    hist: [START],
    peak: START, maxDD: 0,
    ended: false,
  };
}

const price = (ci, t)=> market[ci][Math.max(0, Math.min(t+HIST, HIST+HOURS-1))].c;
const dayLbl = idx => { const d = Math.floor((idx-HIST)/24)+1; return 'Z'+(d>0? d : d-1); };
const stampAbs = idx => dayLbl(idx)+' '+String(idx%24).padStart(2,'0')+':00';
let curCoin = 0, chartMode = 'candle', range = 168;
const RANGES = [{l:'24H',h:24},{l:'7Z',h:168},{l:'30Z',h:720},{l:'6L',h:4320},{l:'1A',h:8760}];
const SPEEDS = [1,2,5,10,50,100,500];

const $ = id => document.getElementById(id);
const fmtUSD = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const fmtCompact = new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1});
const usd = v => fmtUSD.format(v);
const sgnUsd = v => (v>=0?'+':'−')+usd(Math.abs(v));
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
function fmtP(v, ci){ const d = COINS[ci].dec; return v>=1000? fmtUSD.format(v) : '$'+v.toFixed(d+2); }
function fmtQty(q, ci){ return q.toFixed(COINS[ci].dec>=4?2:6); }
function stamp(t){ const d = Math.floor(t/24)+1; return 'Z'+(d>0? d : d-1)+' '+String(((t%24)+24)%24).padStart(2,'0')+':00'; }
