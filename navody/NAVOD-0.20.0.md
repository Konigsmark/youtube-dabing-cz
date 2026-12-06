# Dabing CZ 0.20.0 — titulky SRT a vylepšený vzhled

## Instalace aktualizace
Rozbalte youtube-dabing-cz-0.20.0.zip. V chrome://extensions načtěte složku s manifest.json přes Režim pro vývojáře → Načíst rozbalené. Pokud již používáte pracovní složku youtube-dabing-cz-0.16.0, klikněte u rozšíření na Obnovit. Potom obnovte YouTube. Dole v nabídce ověřte v0.20.0.

## Stažení přeložených titulků
1. Spusťte nový běžný dabing Gemini nebo „Dabing celého videa“.
2. Titulky se sbírají automaticky. Přepínač jejich zobrazení na YouTube může být vypnutý.
3. Po zastavení dabingu nebo dokončení nahrávky klikněte v části „Ke stažení“ na SRT.

SRT funguje i bez zapnutého nahrávání MP4/MP3. V takovém případě začíná čas spuštěním běžného dabingu. Při nahrávání začíná stejným okamžikem jako nahrávka a soubory mají stejný základ názvu. Hodí se tedy k připojení k uloženému MP4. Posun na původní čas YouTube při spuštění uprostřed videa se nepřičítá.

Časování je přibližné: využívá místní čas přehrávaného přeloženého zvuku a příchod textových částí, ne přesné časové značky jednotlivých slov od Gemini. Delší text se dělí do bloků nejvýše se dvěma řádky. Export je UTF-8 s českou diakritikou, pořadovým číslem a časem HH:MM:SS,mmm.

Pokud Gemini neposlal žádný přeložený text, tlačítko SRT zůstane neaktivní. Staré nahrávky vytvořené před touto verzí SRT neobsahují; je nutný nový dabing.

## Zachování souborů
Dokončená nahrávka ukládá MP4, MP3 a případné SRT jako jeden výsledek. Další nahrávka jej nahradí. Samostatný dabing bez nahrávání ukládá poslední SRT zvlášť a nesmaže předchozí MP4/MP3. Pokud SRT pochází z novější relace než video a zvuk, nabídka na rozdíl upozorní. Relace bez přeloženého textu nepřepíše poslední samostatné SRT.

## Vzhled
- Název a délka aktuálního videa.
- Menší hlavní panel, upravená typografie a jemnější grafika zvuku.
- Samostatná karta živého dabingu.
- Tři exportní karty: zelené MP4, modré MP3, fialové SRT.
- Hlavní ovládání a všechny tři formáty jsou viditelné v úvodním pohledu. Delší stavové texty a nastavení se posouvají uvnitř nabídky.

## Ověření
- test-srt.cjs: diakritika, číslování, časové značky, skládání fragmentů, zpožděný zvuk, začátek časové osy, ořez na délku nahrávky, nepřekrývání, escapování, zalamování, prázdný přepis.
- Testovací SRT úspěšně přečetl FFmpeg; výsledek test-preklad-overeno.srt.
- test-recording.cjs: ukládání a stažení SRT spolu s médiem i samostatně, zachování staršího MP4 při samostatném SRT, blokace během běhu, zachování výsledku po prázdné relaci.
- test-ui.cjs: skutečné vykreslení v Edge/Chromium; kliknutí na SRT, povolení/zakázání podle stavu, zachování obou režimů, ostatních exportů a nastavení. Chrome API je nahrazené testovacími odpověďmi, nejde o živé Gemini ani skutečný download dialog.
- Původní testy offscreen a celého videa i kontrola syntaxe prošly. Vizuálně prohlédnuty screenshoty home/ready 0.20.0.
- Živá synchronizace titulků s Gemini ještě nebyla ověřena. Dříve hlášená záměna mužského/ženského hlasu zůstává bez potvrzené opravy.

## Reference implementace
- Popis formátu SRT: https://www.loc.gov/preservation/digital/formats/fdd/fdd000569.shtml
- Přepis a zvuk Live API: https://ai.google.dev/api/live
