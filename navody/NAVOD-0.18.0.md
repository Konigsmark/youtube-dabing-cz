# YouTube Dabing CZ 0.18.0 — Dabing celého videa

## Použití
1. Aktualizujte rozšíření z balíčku youtube-dabing-cz-0.18.0.zip. Rozbalte jej a načtěte složku s manifest.json v chrome://extensions (Režim pro vývojáře → Načíst rozbalené). Pokud používáte zdejší pracovní adresář youtube-dabing-cz-0.16.0, stačí Obnovit rozšíření. Potom obnovte YouTube.
2. V nastavení rozšíření uložte Gemini API klíč. Otevřete video a nechte případnou úvodní reklamu doběhnout.
3. Klikněte na „Dabing celého videa“. Předchozí běžný dabing musí být vypnutý.
4. Video se pozastaví, přetočí na začátek a počká na připravenost Gemini. Teprve pak se zapne nahrávání a přehrávání rychlostí 1×.
5. Po konci se nechá dohrát překlad (čekání nejméně 5 sekund, maximálně 30 sekund). Nahrávka se dokončí automaticky. V nabídce rozšíření se zpřístupní MP4 a MP3 ke stažení.

Nabídku rozšíření lze zavřít; karta YouTube musí zůstat otevřená. Tlačítko během běhu umožňuje proces zastavit a uložit jen dosud přehrané části. MP4 i MP3 zůstávají v poslední lokální nahrávce; další dokončená nahrávka ji nahradí.

## Prodleva na začátku
Připojení k Gemini probíhá před spuštěním videa a před spuštěním nahrávání, takže se čekání na připojení nenahrává jako dlouhý statický začátek. Připravené spojení ovšem neznamená okamžitou první přeloženou větu: služba musí nejprve dostat řeč. Zpoždění generování hlasu vůči obrazu stále zůstává. Následné zarovnání dabingu ani offline překlad celého souboru tato verze neprovádí.

## Rozsah a omezení
- Automatický celý záznam: videa s konečnou délkou do 29 minut. Limit ukládání zůstává 30 minut / přibližně 512 MB. Delší videa se odmítnou před zahájením, aby se nevytvářel údajně celý, ale zkrácený výsledek.
- MP4 obsahuje obraz celé karty a přeložený hlas. Pro čistý obraz použijte celou obrazovku přehrávače; běžná stránka, titulky a ovládání mohou být součástí obrazu. MP3 obsahuje přeložený hlas.
- Zpracování probíhá v reálném čase. Pauza přehrávání prodlužuje záznam. Reklama, přetočení, změna videa nebo chyba služby automatický proces přeruší a ohlásí částečný výsledek. Změna rychlosti během běhu se vrací na 1×.
- Předchozí rychlost, hlasitost, ztlumení a opakování přehrávání se po ukončení obnoví. Video zůstane pozastavené.
- Soubory se nestahují do počítače bez volby uživatele; po automatickém dokončení jsou k dispozici dvě tlačítka a dialog uložení.

## Ověření
- node --check všech vlastních JS souborů prošel.
- test-offscreen.cjs a test-recording.cjs prošly.
- test-full-video.cjs prošel: čekání na připravení, nahrávání před play, přetočení na nulu, automatické dokončení, obnovení nastavení, chyba služby, zrušení během startu, kontrola délky a přerušení při přetočení.
- Tyto testy používají náhrady prohlížečových API. Živá karta YouTube, skutečný záznam MP4 a návaznost na živý Google API zatím nebyly v této relaci ověřeny.
