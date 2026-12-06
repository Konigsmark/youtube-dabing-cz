# YouTube Dabing CZ 0.17.0 — MP4 a MP3

## Instalace aktualizace
Rozbalte youtube-dabing-cz-0.17.0.zip. V Chrome otevřete chrome://extensions, zapněte Režim pro vývojáře a načtěte složku s manifest.json. Pokud již používáte zdejší pracovní složku youtube-dabing-cz-0.16.0, klikněte u rozšíření na Obnovit. Potom obnovte kartu YouTube. Číslo nové verze je 0.17.0.

## Uložení videa a překladu
1. V nabídce rozšíření zapněte „Nahrávat dabing do MP4 a MP3“. Tím se vybere Google (Gemini Live); potřebuje uložený Gemini klíč.
2. Spusťte dabing a přehrávejte video. Pro kompletní záznam začněte od začátku. Obrazem je obsah celé karty: pro samotné video přepněte přehrávač na celou obrazovku.
3. Klikněte na „Dokončit nahrávku“ (dabing dále běží), nebo vypněte dabing.
4. Klikněte na „Stáhnout video MP4 s dabingem“ a/nebo „Stáhnout překlad MP3“ a zvolte místo uložení.

MP4 používá H.264 a AAC. MP3 se skutečně kóduje do MPEG Audio, nejde o přejmenovaný soubor. Oba výstupy obsahují přeložený hlas, bez originální zvukové stopy. Záznam odpovídá živému přehrávání, včetně zpoždění překladu, pauz, posunů a obsahu karty. Nejde o dodatečné stažení nepřehraných částí YouTube videa ani offline zpracování celého odkazu.

Nahrávání je omezeno na 30 minut nebo přibližně 512 MB. Dokončená poslední nahrávka se ukládá lokálně do IndexedDB rozšíření, přežije zavření nabídky a další spuštění prohlížeče. Další dokončená nahrávka ji nahradí; stažené soubory se nemažou. Rozpracovaná nahrávka při pádu/zavření prohlížeče může být ztracena. Před aktualizací nebo odinstalováním si nahrávku stáhněte.

Chrome musí podporovat MediaRecorder s H.264/AAC; dostupnost se ověřuje za běhu a při chybě se zobrazí hlášení. Vestavěný hlas, Azure a ElevenLabs nejsou součástí této nahrávací větve.

## Ověření tohoto sestavení
- Syntaxe vlastních JS souborů: prošla.
- Regresní test offscreen: prošel.
- Test nahrávání s náhradami prohlížečových API: prošel (dokončení, uložené bloby, blokace stažení při nahrávání, validace formátu, opakované zastavení).
- Skutečný MP3 enkodér: vytvořen testovací tón 48 kHz, FFmpeg jej bez chyby dekódoval.
- Živý záznam karty do MP4, synchronizace, dialog stahování a živé Gemini API v této relaci nebyly ověřeny. MP4 v mock testu není skutečný video soubor.

## Použitá knihovna a dokumentace
Lokálně přibalený lamejs 1.2.1 (https://www.npmjs.com/package/lamejs), licence v src/vendor/lamejs-LICENSE.txt. Zdrojový balíček lamejs-1.2.1.tgz je uložen v pracovní složce. Žádný kód se nenačítá z CDN za běhu.
MediaRecorder: https://developer.chrome.com/blog/mediarecorder/
