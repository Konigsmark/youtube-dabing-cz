# Youtube Dabing by (c) FK — 0.27.0

Ovládání přeložených titulků Gemini a větší písmo. Sestaveno 10. 12. 2026. Obsahuje i novinky 0.25.0 a 0.26.0 (původní zvuk pod dabingem, utlumení řeči), které se naživo ještě nezkoušely.

## Co je nové

1. **Titulky v okně rozšíření.** V části „Dabing při sledování“ je přepínač „Přeložené titulky“ a pod ním velikost Malé / Střední / Velké / Největší.
   - Platí hned, i během dabingu.
   - Vypnutí smaže titulek, který je zrovna na obrazovce.
   - Je vidět jen v režimu Gemini.
2. **Velikost titulků:** Střední je dosavadní velikost. Malé je 0,8×, Velké 1,25× a Největší 1,5×. Dlouhá věta se dál zmenší, aby se vešla na dva řádky.
3. **Vzhled v Nastavení → Gemini Live Translate**, pod „Zobrazovat přeložené titulky“:
   - velikost;
   - poloha: Dole, nebo Výš (nad ovládáním);
   - pozadí: Průhledné, Poloprůhledné (dosavadní), nebo Tmavé;
   - barva písma: Žlutá (dosavadní), nebo Bílá.
4. **Tlačítko T na liště přehrávače YouTube**, hned vedle tlačítka DAB, titulky zapne a vypne. Zelená ikona znamená, že titulky jsou zapnuté. V jiném režimu než Gemini se tlačítko skryje.
5. **Větší písmo v Nastavení:**
   - popisky, přepínače a seznamy 15 px (dřív 11 px);
   - vysvětlivky 14 px;
   - poznámky 13 px;
   - nadpisy karet 19 px;
   - drobné nápisy 11 px.
6. **Okno rozšíření o 12 % větší**, celé včetně písma a tlačítek. Je širší (asi 493 px místo 440 px) a výška zůstává 600 px, takže se víc posouvá.

## Jak ji zapnout

1. Otevři `chrome://extensions`.
2. Na kartě „Youtube Dabing by (c) FK“ klikni na kulatou šipku (obnovit). Verze má být **0.27.0**.
3. Stránku s videem na YouTube obnov klávesou F5. Bez toho se tlačítko T neobjeví.

## Test

1. Otevři Nastavení a zkontroluj, jestli se písmo dobře čte.
2. Otevři okno rozšíření. Má být o něco větší a celé vidět, včetně spodního řádku s verzí.
3. Spusť dabing Gemini. Přepni velikost titulků v okně. Titulky se mají hned změnit.
4. Na liště přehrávače klikni na T. Titulky mají zmizet, dalším kliknutím se vrátí.
5. V Nastavení zkus polohu Výš, Tmavé pozadí a Bílou barvu.

## Co není ověřeno

Testy proběhly v Edge bez hlavičky, bez sítě a bez klíče:

- Vzhled titulků a tlačítko T byly ověřené na napodobené stránce YouTube, s napodobeným rozšířením a styly rozšíření.
- Okno a Nastavení byly ověřené na balíčku načteném jako skutečné rozšíření.

Neověřeno zůstává:

1. Tlačítko T na skutečné liště YouTube: jak vypadá a jestli se tam vejde, hlavně v malém přehrávači.
2. Okno rozšíření ve skutečném Chromu: jestli se zvětšené okno vejde celé, bez ořezání a bez posuvníku do strany.
3. Titulky „Výš“ na celé obrazovce a v malém přehrávači.
4. Vše z 0.25.0 a 0.26.0 naživo. Z 0.24.0 hlasy kromě Charon, přesnost ceny a soubory z „Dabingu celého videa“.

## Návrat

Předchozí balíček je `vydani\youtube-dabing-cz-0.26.0.zip`. Rozbal ho do samostatné složky a v `chrome://extensions` ho načti přes „Načíst rozbalené“. Klíč je pak potřeba zadat znovu.
