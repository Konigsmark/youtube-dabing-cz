# Youtube Dabing by (c) FK — 0.26.0

Utlumení řeči v původním zvuku: pod dabingem Gemini zůstane hlavně hudba a ruchy. Sestaveno 10. 12. 2026. Obsahuje i novinku z 0.25.0 (původní zvuk pod dabingem), která se naživo ještě nezkoušela. Postup k ní je v `navody\NAVOD-0.25.0.md`.

## Co je nové

1. **Přepínač „Utlumit řeč v originálu“.** Je v okně rozšíření pod „Původní zvuk pod dabingem“ a v Nastavení → Gemini Live Translate.
   - V okně je vidět jen v režimu Gemini a jen když původní zvuk není „vypnuto“.
   - Výchozí je vypnutý.
   - Změna platí hned, i během dabingu.
   - Když je zapnuté „Nahrávat i původní zvuk“, jde do nahrávky originál upravený stejně.
2. **Jak to pracuje.** Rozšíření samo pozná, jestli je zvuk videa stereo, nebo mono, a podle toho zvolí postup:
   - **Stereo** (filmy, klipy, většina hudby): řeč bývá namíchaná uprostřed, hudba a ruchy do stran. Rozšíření střed odečte a basy doplní zpět. Řeč zmizí nejvíc, ale zmizí i všechno ostatní, co je uprostřed (často zpěv, sólové nástroje, část efektů).
   - **Mono** (většina webinářů a přednášek): střed odečíst nejde. Rozšíření ztlumí pásmo řeči (250–4000 Hz) a nechá basy a výšky. Řeč je pak hodně přidušená, ale hluboké tóny hlasu a sykavky zůstanou slyšet. Hudba zní přidušeně.
   - Postup se rozhodne zhruba do 2 sekund od začátku zvuku a na videu se jednou ukáže hlášení, například „Utlumení řeči: stereo zvuk, odečítám střed s řečí…“.

Je to úprava filtry, ne umělá inteligence. Řeč úplně nezmizí, jen se výrazně ztlumí.

## Jak ji zapnout

1. Otevři `chrome://extensions`.
2. Na kartě „Youtube Dabing by (c) FK“ klikni na kulatou šipku (obnovit). Verze má být **0.26.0**.
3. Stránku s videem na YouTube obnov klávesou F5.

## Test

1. Pusť video s hudbou a mluveným slovem (třeba film nebo dokument). Spusť dabing.
2. V okně rozšíření nastav „Původní zvuk pod dabingem“ na 20–30 %. Má být slyšet tichý originál.
3. Zapni „Utlumit řeč v originálu“. Na videu se objeví hlášení stereo nebo mono. Původní řeč má výrazně ztichnout, hudba a ruchy mají zůstat.
4. Vyzkoušej i webinář (mono). Řeč bude přidušená, ne úplně pryč.
5. Napiš mi, který postup se ukázal a jak to znělo.

## Co není ověřeno

Testy proběhly v Edge bez hlavičky, bez sítě a bez klíče:

- **Utlumení na skutečném zvuku** (zkušební tóny 80 Hz až 7 kHz):
  - stereo: řeč uprostřed klesla o 66 dB, tóny ze stran zůstaly (−6 dB), basa zůstala;
  - mono: pásmo řeči kleslo o 43 dB, basy a výšky zůstaly;
  - postup se rozpoznal správně a hlášení přišlo jednou.
- **Zapojení a ovládání:** zapojení, přepínání za běhu a uložení byly ověřené s napodobeným zvukem a na balíčku načteném jako skutečné rozšíření.

Neověřeno zůstává:

1. Jak to zní na skutečném videu. Skutečná řeč není čistý tón, takže výsledek bude slabší než v testu.
2. Jestli Chrome zachycený zvuk karty dává opravdu stereo. Kdyby ho dával jen mono, použije se vždy postup pro mono.
3. Vše z 0.25.0: originál pod dabingem naživo a nahrávka s originálem.
4. Z 0.24.0: hlasy kromě Charon, přesnost odhadu ceny, soubory z „Dabingu celého videa“.

## Návrat

Předchozí balíčky jsou `vydani\youtube-dabing-cz-0.25.0.zip` (bez utlumení řeči) a `vydani\youtube-dabing-cz-0.24.0.zip` (bez původního zvuku). Rozbal vybraný do samostatné složky a v `chrome://extensions` ho načti přes „Načíst rozbalené“. Klíč je pak potřeba zadat znovu.
