# Dabing CZ 0.19.0 — nové rozhraní Gemini Live Translate

## Co je nové
- Nový tmavý vzhled s mátovým akcentem, vlastními vektorovými ikonami a zvukovou grafikou.
- Přehledné oddělení dabingu celého videa a dabingu při sledování.
- Viditelný výběr jazyka, průběh podle skutečné pozice videa, stav připojení a samostatné karty MP4 / MP3.
- Gemini API klíč a titulky jsou na prvním místě nastavení. Ostatní hlasové služby zůstávají dostupné. Ovladače rychlosti, výšky a hlasitosti ostatních hlasů se při Gemini nezobrazují, protože v tomto režimu neměly účinek.
- Ošetřené neaktivní a chybové stavy, ovládání klávesnicí, respektování omezení animací. Záhlaví a spodní stav zůstávají viditelné, obsah nastavení se posouvá.
- Sjednocený vzhled tlačítek a hlášení na YouTube. Původní titulky a jejich pozadí s alfa 0.25 zůstaly zachovány.

## Jak aktualizovat
Rozbalte youtube-dabing-cz-0.19.0.zip a v chrome://extensions načtěte složku s manifest.json (Režim pro vývojáře → Načíst rozbalené). Pokud již používáte místní pracovní složku youtube-dabing-cz-0.16.0, stačí u rozšíření kliknout na Obnovit. Potom obnovte kartu YouTube. Správná verze je 0.19.0, viditelná dole v nabídce.

## Hlas Gemini
Oba režimy používají stejný setup Gemini Live Translate. V celém dabingu se nyní před zapnutím záznamu neposílá zvuk pozastavené karty. Jde o opravu toku vstupu při startu; není ověřeno, že odstraňuje nesprávné přiřazení mužského hlasu ženě. Google tento problém uvádí jako omezení modelu: https://ai.google.dev/gemini-api/docs/live-api/live-translate#limitations.

Nebylo přidáno neověřené vynucení ženského hlasu. Je potřeba poslech stejného videa v obou režimech s živým Gemini. Tato verze neopravuje prokazatelně volbu mužského/ženského hlasu modelu.

## Ověření
- Skutečné vykreslení v Chromium / Edge, screenshoty hlavní obrazovky, nastavení, běhu, hotové nahrávky a chyby.
- Test ovládání přes Playwright: ukládání jazyka a nastavení, přepínání poskytovatele, titulky, start/stop obou režimů, průběh, povolení a vyvolání MP4/MP3, chybový stav. Bez vodorovného přetečení a bez JS výjimek. Rozhraní chrome.* bylo nahrazeno testovacími odpověďmi; nešlo o živé API ani skutečné stažení.
- Regresní testy offscreen, nahrávání a celého videa prošly. Přidána kontrola, že se během přípravy celého videa neposílá vstup a po zapnutí nahrávání se obnoví.
- Syntaxe všech vlastních JS souborů prošla. Živý hlas Gemini ani skutečný záznam MP4 nebyly v této relaci testovány.

Zachována omezení: celé video do 29 minut, záznam do 30 minut / přibližně 512 MB, obraz celé karty, přirozené zpoždění překladu. Při nové nahrávce se nahrazuje poslední místně uložená nahrávka.
