# Youtube Dabing by (c) FK — 0.24.0

Tři věci převzaté z aplikace DAB pro Android: hlasitost dabingu, všech 30 hlasů Gemini a odhad ceny. Sestaveno 10. 12. 2026. Překlad, modely (Gemini 4 se zálohou na 3.5) a nahrávání se nemění.

## Co je nové

1. **Hlasitost dabingu − / +.** V okně rozšíření pod „Dabing při sledování“ je řádek „Hlasitost dabingu“. Každý stisk je krok o 3 dB, od −24 dB do +12 dB; 0 dB je původní hlasitost Gemini.
   - Nad 0 dB se hlas zesílí. Omezovač hlídá, aby hlas nechrčel.
   - Změna platí hned, i během dabingu.
   - Na nahrávku MP4 a MP3 hlasitost nemá vliv, ukládá se vždy původní úroveň.
   - Totéž jde nastavit posuvníkem v Nastavení → Gemini Live Translate → „Hlasitost dabingu“.
   - Řádek je vidět jen v režimu Gemini. Ostatní režimy mají svoje „Hlasitost dabingu“ v Nastavení jako dřív.
2. **Všech 30 hlasů Gemini 4.** Nastavení → „Hlas dabingu“ má kromě Napodobit / Mužský / Ženský i skupinu „Další hlasy Gemini 4“, například „Puck · muž — svižný“. Seznam i pohlaví jsou stejné jako v Androidu.
   - Když vybereš hlas ze seznamu, okno rozšíření ho ukáže pod volbou hlasu („Vlastní hlas Puck · muž — svižný“). Žádné ze tří tlačítek pak nesvítí.
   - Kliknutím na Napodobit, Mužský nebo Ženský se vrátíš k rychlé volbě.
   - Gemini 3.5 hlas dál vždy napodobuje.
   - Když Google hlas odmítne, dabing pokračuje s napodobením mluvčího a oznámí to (beze změny).
3. **Odhad ceny.** Během dabingu ukazuje stavový řádek dole v okně rozšíření například „Gemini 4 Live Translate · běží · asi 3 Kč“. Při dabingu celého videa stejně.
   - Počítá se od chvíle, kdy Gemini hlásí „připraven“. Obnova spojení počítání nevynuluje.
   - Sazba je hrubý odhad asi 1 Kč za minutu vč. DPH, stejná pro oba modely a stejná jako v Androidu. Skutečnou útratu najdeš ve vyúčtování Googlu.

Celý seznam hlasů načítaný z Googlu tvým klíčem (tlačítko v Androidu) rozšíření nemá; nabízí pevný seznam 30 hlasů.

## Jak ji zapnout

1. Otevři `chrome://extensions`.
2. Na kartě „Youtube Dabing by (c) FK“ klikni na kulatou šipku (obnovit). Verze má být **0.24.0**.
3. Stránku s videem na YouTube obnov klávesou F5.

Rozšíření načtené ze složky `D:\Claude-code\youtube-dabing-cz` si klíč i nastavení ponechá. Když karta ukazuje jinou verzi, klikni „Načíst rozbalené“ a vyber `D:\Claude-code\youtube-dabing-cz`. Klíč pak bude potřeba zadat znovu.

## Test

1. Na YouTube klikni na ikonu rozšíření a spusť dabing („Spustit“).
2. **Hlasitost:** mačkej **+** a **−**. Hlas Gemini má hned zesílit a zeslábnout. Vyzkoušej i +9 až +12 dB a poslouchej, jestli hlas nechrčí.
3. **Cena:** stavový řádek dole má po chvíli ukazovat „· asi 1 Kč“ a s časem přibývat.
4. **Hlas:** dabing zastav, v Nastavení vyber jiný hlas (například Puck) a spusť znovu. Má mluvit vybraný hlas.

## Co není ověřeno

Testy proběhly v Edge bez hlavičky, bez sítě a bez klíče:

- Zvukový řetězec, předání hlasu Googlu a hlasitost byly ověřené s napodobeným zvukem.
- Měření doby běhu bylo ověřené na napodobené stránce YouTube.
- Okno rozšíření, Nastavení a předání změny hlasitosti z pozadí byly ověřené na balíčku načteném jako skutečné rozšíření.

Neověřeno zůstává:

1. Jak hlasitost a omezovač znějí naživo, hlavně zesílení +9 až +12 dB.
2. Jestli Google všech 30 hlasů v živém překladu přijme. Naživo je ověřený jen mužský hlas Charon (potvrdil jsi 6. 12. 2026).
3. Jak přesně odhad ceny sedí se skutečnou útratou v Google AI Studio.
4. Vzhled ve skutečném okně Chromu.
5. Z 0.23.0 zbývá: soubory z „Dabingu celého videa“.

## Návrat

Předchozí balíček je `vydani\youtube-dabing-cz-0.23.1.zip`. Rozbal ho do samostatné složky a v `chrome://extensions` ji načti přes „Načíst rozbalené“. Klíč je pak potřeba zadat znovu.
