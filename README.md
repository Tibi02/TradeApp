# Simulator Crypto — 12A

Simulator educațional de trading crypto, care rulează în browser. Piața e sintetică și generată determinist dintr-un *seed*: același seed produce aceeași piață, deci strategiile se pot compara între ele.

## Pornire

Nu are nevoie de instalare sau de server. Deschide `index.html` în browser (dublu-click).

Opțional, cu un server local:

```sh
python3 -m http.server 8000   # apoi http://localhost:8000
```

## Ce conține

- 20 de monede fictive, 2 ani de date orare (730 de zile) plus 6 luni de istoric vizibil înainte de start
- timp controlat cu Start / Pauză (vitezele x1–x500) sau avans exact cu **+1 oră / +1 zi / +7 zile**
- tranzacționare spot și futures (long / short, levier până la 50x, stop-loss, take-profit, trailing stop, lichidare, funding)
- ordine la piață și ordine limită, spread bid/ask, comisioane
- indicatori: MA 20/50/200, Bollinger, volum, RSI, MACD, calculați pe o durată de lumânare aleasă de elev (1h, 4h, 12h, 1z, 1 săpt.), care nu se schimbă când modifici intervalul afișat; desen de niveluri și linii de trend
- știri (evenimente, anunțuri programate, zvonuri, știri macro), cu pauză automată la știrile relevante
- motiv obligatoriu (minim 5 caractere) pentru fiecare decizie: cumpărare, vânzare, închidere, anulare
- datele proiectului (📝 Proiect): numele elevului, tema, ipoteza, regulile strategiei
- jurnal de tranzacții, export CSV, raport de performanță (randament, drawdown, Sharpe, profit factor, comparație cu piața), descărcabil ca fișier HTML cu graficul contului și jurnalul complet
- salvare automată în browser și salvare / încărcare din fișier JSON (include datele proiectului și lista deciziilor)

## Verificarea fișierelor (pentru profesor)

Butonul **🔍 Verifică** re-simulează un fișier de salvare de la zero, din seed și din lista deciziilor elevului, apoi compară rezultatul cu ce scrie în fișier. Orice modificare manuală a cash-ului, a deținerilor, a jurnalului sau a P/L-ului apare ca diferență.

Opțional, se poate adăuga și o salvare intermediară predată anterior. Deciziile din ea trebuie să apară neschimbate la începutul fișierului final; altfel istoricul a fost refăcut.

Limită: aceeași piață se obține din același seed, deci un elev poate rula simularea înainte, să vadă ce urmează, și apoi să o reia. Verificarea nu poate detecta asta. Salvările intermediare predate la termen și întrebările la prezentare rămân necesare.

Salvările din versiunea anterioară (format v3) se încarcă în continuare, dar nu pot fi verificate pentru că nu conțin lista deciziilor.

## Structura

```
index.html          structura paginii
css/style.css       stiluri
js/config.js        constante, lista monedelor, generatorul de numere aleatoare
js/market.js        generarea pieței (factor comun + mișcarea fiecărei monede)
js/news.js          generarea știrilor
js/state.js         starea simulării, prețuri, formatare
js/trading.js       spread, comisioane, futures, deciziile elevului (acțiuni), evaluarea fiecărei ore
js/loop.js          bucla de timp (Start / Pauză, viteze, +1 oră / +1 zi / +7 zile)
js/report.js        raportul de performanță (și exportul lui), fereastra de final, formularul Proiect
js/indicators.js    SMA, EMA, deviație standard, RSI
js/charts.js        graficul de preț, oscilatorul, graficul contului
js/render.js        afișarea contului, pozițiilor, jurnalului, știrilor
js/storage.js       salvare / încărcare, datele proiectului, validarea fișierelor de salvare
js/verify.js        verificarea fișierelor prin re-simulare
js/main.js          legarea butoanelor și pornirea aplicației
```

Fișierele JS sunt scripturi clasice (nu module ES), încărcate în ordinea din `index.html`, ca pagina să funcționeze și deschisă direct din fișier (`file://`), unde browserele blochează modulele.
