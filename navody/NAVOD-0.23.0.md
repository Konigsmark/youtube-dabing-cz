# Youtube Dabing by (c) FK — 0.23.0

Rozšíření pro Chrome dostalo to, co už umí aplikace DAB v telefonu: Gemini 4 Live Translate, volbu hlasu a vzhled Aurora. Sestaveno 6. 12. 2026.

## Co je nové

1. **Gemini 4 Live Translate** je výchozí model. Když ho Google pro klíč nespustí, dabing sám pokračuje s Gemini Live Translate 3.5 a oznámí to. Model jde přepnout v Nastavení → „Model překladu“.
2. **Volba hlasu** přímo v okně rozšíření: **Napodobit** (hlas podle mluvčího z videa), **Mužský** (Charon), **Ženský** (Kore). Stejná volba je i v Nastavení. Změna platí od dalšího spuštění dabingu; za běhu je přepínač jen ke čtení.
3. **Když Google pevný hlas odmítne**, dabing pokračuje s napodobením mluvčího a oznámí to.
4. **Navázání po výpadku spojení** rozšíření umělo už od 0.22.x. Nově platí: když Google navázání na starou relaci odmítne, začne se nová relace místo ukončení dabingu, a dočasná chyba služby (500–504) se zkusí znovu.
5. **Vzhled Aurora** v okně rozšíření a v Nastavení. Tlačítko DAB a titulky přímo na stránce YouTube se nemění.

Pevný hlas umí jen Gemini 4. Při zvoleném Gemini 3.5 je přepínač hlasu zamčený na „Napodobit“.

## Jak ji zapnout

1. Otevři `chrome://extensions`.
2. Na kartě „Youtube Dabing by (c) FK“ se podívej, odkud je načtená.
   - Je to `D:\Claude-code\youtube-dabing-cz`: klikni na kulatou šipku (obnovit).
   - Je to jiná složka: klikni „Načíst rozbalené“, vyber `D:\Claude-code\youtube-dabing-cz` a starou kartu vypni.
3. Na kartě má být verze **0.23.0**.
4. Stránku s videem na YouTube obnov klávesou F5.

API klíč i nastavení zůstávají. Chrome je drží u rozšíření, ne v jeho složce.

## Test

1. Otevři video na YouTube, klikni na ikonu rozšíření.
2. Nahoře má být „GEMINI 4 LIVE TRANSLATE“. Vyber hlas **Mužský** a dej „Spustit“.
3. Sleduj: mluví mužský hlas? Běží titulky? Ve spodním řádku okna má být „Gemini 4 Live Translate · běží“.
4. Když se objeví hláška „Pokračuji s Gemini Live Translate 3.5“ nebo „Hlas … Google odmítl“, napiš mi její přesné znění.
5. Potom zkus „Dabing celého videa“ na krátkém videu a zkontroluj soubory MP4, MP3, SRT a MD.

## Co není ověřeno

Sestavení, testy jádra bez sítě a načtení balíčku jako skutečného rozšíření v Edge prošly. Placené API jsem nevolal, takže neověřeno zůstává:

1. Zda Gemini 4 v rozšíření opravdu překládá. V telefonu živý překlad fungoval (test 0.4.0) a výchozí model je tam Gemini 4; který model ten test použil, ale zapsané nemám.
2. Zda Gemini 4 vrací **přepis** pro titulky, SRT a MD. Rozšíření o něj žádá stejně jako u 3.5; telefon přepis nepoužívá, takže to nikdo nezkoušel. Když Google kvůli přepisu relaci odmítne, dabing skončí u Gemini 3.5. Když ho jen nepošle, titulky zůstanou prázdné a je potřeba v Nastavení přepnout model na 3.5.
3. Zda Gemini 4 přijme pevný hlas (Charon, Kore).
4. Přesné znění, kterým Google odmítá model nebo hlas. Rozpoznání je napsané podle obvyklých hlášek.
5. Vzhled ve skutečném okně Chromu. Snímky jsou z Edge se stejnými rozměry okna.

## Verze pro Chrome Web Store

Beze změny, stále zastaralá (soubory z 0.16.0). Tato verze je jen osobní.

## Návrat

Předchozí balíček je `vydani\youtube-dabing-cz-0.22.7.zip`, zdroje před změnou `vydani\zaloha-zdroju-0.22.7.zip`. Návrat: rozbal balíček do samostatné složky a v `chrome://extensions` ji načti přes „Načíst rozbalené“.
