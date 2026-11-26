'use strict';
const START = 20000;      // capitalul inițial
const HOURS = 730*24;     // date de piață pentru 2 ani
const HIST = 180*24;      // istoric de 6 luni vizibil înainte de ziua 1
const SAVE_KEY = 'simcrypto12A-v3';
// beta = sensibilitatea la piața crypto în ansamblu (1 = se mișcă odată cu piața, >1 = amplifică)
const COINS = [
  {sym:'NOVA', name:'Nova (cap. mare)',          p0:64000, vol:0.004,  jump:0.10, dec:0, beta:1.0},
  {sym:'QNT',  name:'Quanta (smart-contract)',   p0:3200,  vol:0.006,  jump:0.14, dec:1, beta:1.15},
  {sym:'PLS',  name:'Pulsar (risc ridicat)',     p0:1.85,  vol:0.013,  jump:0.28, dec:4, beta:1.5},
  {sym:'AUR',  name:'Aurum (cap. mare)',         p0:98500, vol:0.0035, jump:0.08, dec:0, beta:0.9},
  {sym:'HLX',  name:'Helix (smart-contract)',    p0:142,   vol:0.0065, jump:0.15, dec:2, beta:1.2},
  {sym:'ORB',  name:'Orbit (layer 2)',           p0:12.4,  vol:0.008,  jump:0.18, dec:3, beta:1.3},
  {sym:'VLT',  name:'Volt (plăți rapide)',       p0:0.92,  vol:0.009,  jump:0.20, dec:4, beta:1.25},
  {sym:'ZEN',  name:'Zenith (stocare)',          p0:8.6,   vol:0.0075, jump:0.16, dec:3, beta:1.1},
  {sym:'KRM',  name:'Karma (gaming)',            p0:0.34,  vol:0.012,  jump:0.26, dec:4, beta:1.45},
  {sym:'NBL',  name:'Nebula (interoperabilitate)', p0:27,  vol:0.007,  jump:0.15, dec:2, beta:1.15},
  {sym:'FRG',  name:'Forge (DeFi)',              p0:63,    vol:0.0085, jump:0.19, dec:2, beta:1.35},
  {sym:'ECH',  name:'Echo (social)',             p0:0.052, vol:0.014,  jump:0.30, dec:5, beta:1.55},
  {sym:'TTN',  name:'Titan (infrastructură)',    p0:410,   vol:0.0055, jump:0.13, dec:1, beta:1.05},
  {sym:'LMN',  name:'Lumen (energie)',           p0:3.7,   vol:0.0095, jump:0.21, dec:3, beta:1.3},
  {sym:'RFT',  name:'Rift (meme, risc extrem)',  p0:0.0071,vol:0.020,  jump:0.45, dec:6, beta:1.9},
  {sym:'SGE',  name:'Sage (oracol de date)',     p0:18.9,  vol:0.0072, jump:0.16, dec:2, beta:1.2},
  {sym:'CYP',  name:'Cypher (confidențialitate)',p0:155,   vol:0.0078, jump:0.17, dec:1, beta:1.1},
  {sym:'DRM',  name:'Dram (micro-plăți)',        p0:0.145, vol:0.011,  jump:0.24, dec:4, beta:1.4},
  {sym:'AXM',  name:'Axiom (identitate)',        p0:5.2,   vol:0.0088, jump:0.20, dec:3, beta:1.25},
  {sym:'WSP',  name:'Wisp (IoT, risc ridicat)',  p0:0.019, vol:0.016,  jump:0.34, dec:5, beta:1.65},
];

function hashSeed(str){
  let h = 1779033703 ^ str.length;
  for (let i=0;i<str.length;i++){ h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h<<13)|(h>>>19); }
  return (h>>>0) || 1;
}
function mulberry32(a){ return function(){ a|=0; a=(a+0x6D2B79F5)|0; let t=Math.imul(a^(a>>>15),1|a); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }
