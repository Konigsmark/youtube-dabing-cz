# Youtube Dabing by (c) FK — 0.25.0

Původní zvuk videa může v režimu Gemini hrát potichu pod dabingem, stejně jako v aplikaci DAB pro Android. Sestaveno 10. 12. 2026. Všechno z 0.24.0 zůstává (hlasitost dabingu, 30 hlasů, odhad ceny).

## Proč to dřív nešlo

Při překladu Gemini rozšíření zachytává zvuk karty a Chrome ho při tom v kartě úplně ztlumí. Proto byl do 0.24.0 slyšet jen dabing. Teď se zachycený zvuk vrací do reproduktorů, ale zeslabený. Do Gemini jde dál v plné síle, takže kvalita překladu se nemění.

## Co je nové

1. **Okno rozšíření:** pod „Hlasitost dabingu“ je řádek „Původní zvuk pod dabingem − vypnuto +“.
   - Každý stisk je krok o 5 %, od „vypnuto“ do 50 %.
   - Změna platí hned, i během dabingu.
   - Výchozí je „vypnuto“, tedy jen dabing jako dosud.
   - Řádek je vidět jen v režimu Gemini.
2. **Nastavení → Gemini Live Translate:** posuvník „Původní zvuk pod dabingem“ (totéž co řádek v okně).
3. **Nahrávání:** přepínač „Nahrávat i původní zvuk“, výchozí vypnutý.
   - Zapnutý přidá do nahrávky MP4 a MP3 i původní zvuk, stejně ztišený jako při poslechu.
   - Platí od dalšího spuštění dabingu.
   - Vypnutý: nahrávka obsahuje jen dabing jako dosud.

Dabing přichází od Gemini s malým zpožděním (asi 1–3 s), takže pod ním uslyšíš původní řeč o kousek dřív. Stejně je to v Androidu.

## Jak ji zapnout

1. Otevři `chrome://extensions`.
2. Na kartě „Youtube Dabing by (c) FK“ klikni na kulatou šipku (obnovit). Verze má být **0.25.0**.
3. Stránku s videem na YouTube obnov klávesou F5.

## Test

1. Spusť dabing a v okně rozšíření přidej **+** u „Původní zvuk pod dabingem“ na 15–20 %. Pod dabingem má být slyšet tichý originál (hudba, ruchy i původní řeč).
2. Vrať ho na „vypnuto“. Má být slyšet jen dabing.
3. Volitelně: zapni v Nastavení „Nahrávat i původní zvuk“, nahraj kousek a přehraj MP4. Má v něm být dabing i ztišený originál.

## Co není ověřeno

Testy proběhly v Edge bez hlavičky, bez sítě a bez klíče:

- Zapojení zvuku a změny za běhu byly ověřené s napodobeným zvukem, včetně přimíchání do nahrávky.
- Okno rozšíření, Nastavení a předání změny z pozadí byly ověřené na balíčku načteném jako skutečné rozšíření.

Neověřeno zůstává:

1. Jak originál pod dabingem zní naživo (skutečný záchyt karty se v testu spustit nedá).
2. Nahrávka s originálem v přehrávači.
3. Z 0.24.0 zbývá: jestli Google přijme všech 30 hlasů (naživo ověřen jen Charon), přesnost odhadu ceny a soubory z „Dabingu celého videa“.

Naživo ověřeno 10. 12. 2026 (0.24.0): hlasitost dabingu − / + a odhad ceny fungují.

## Návrat

Předchozí balíček je `vydani\youtube-dabing-cz-0.24.0.zip`. Rozbal ho do samostatné složky a v `chrome://extensions` ji načti přes „Načíst rozbalené“. Klíč je pak potřeba zadat znovu.
