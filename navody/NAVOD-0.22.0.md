# Youtube Dabing by (c) FK — 0.22.0

## Dohodnuté změny

- Název aplikace v záhlaví, názvu karty a seznamu rozšíření: **Youtube Dabing by (c) FK**.
- Název hlasového režimu: **Gemini Live Translate 3.5**. Používaný model API zůstává `gemini-3.5-live-translate-preview`.
- Tlačítko u titulků YouTube používá aktuálně vybraný režim. Výchozí režim je nyní shodný s nabídkou rozšíření: Gemini. Výslovně uložená volba Automaticky zůstává automatickou volbou podle titulků.
- Změna režimu za běhu přepne dabing bez dalšího kliknutí na Spustit. U tlačítka je vidět název režimu a stav přepínání. Před spuštěním se znovu načte uložená volba. Nejdříve se ukončí předchozí služba; při několika rychlých změnách platí poslední volba.
- Chybějící klíč Azure/ElevenLabs/Gemini nebo chyba cloudového hlasu zobrazí chybu a zastaví pokus. Aplikace nenahradí výslovně vybranou službu hlasem prohlížeče.

## Textový přepis MD

Po dokončení dabingu Gemini je vedle MP4, MP3 a SRT dostupné tlačítko **MD – Textový přepis**. Soubor obsahuje nadpis s přeloženým názvem videa, údaj o jazyce a přeložený text rozdělený do odstavců. Používá stejný přeložený základ názvu jako ostatní formáty, například `Jak funguje vesmír [cs].md`.

MD vzniká z již přijatého překladu Gemini. Nevyžaduje další překlad ani dodatečný API požadavek. Na rozdíl od SRT neobsahuje časové značky a jeho obsah se neomezuje podle časové délky titulkových bloků.

Pro přepis celého videa použijte **Dabing celého videa** a nechte zpracování dokončit. Při zastavení, chybě či změně videa jde pouze o zpracovanou část. MD se ukládá také při běžném Gemini bez nahrávání obrazu a při vypnutém zobrazení titulků. Starší relace bez uloženého MD jej zpětně nezískají.

Samostatný textový přepis z novějšího dabingu může patřit k jiné relaci než poslední MP4/MP3; panel na tuto situaci upozorní. Prázdná relace dosavadní dokončené texty nenahrazuje.

## Přepínání a nahrávání

Zvolením jiného režimu než Gemini se vypne volba ukládání videa a zvuku, protože toto nahrávání používá výstup Gemini. Zapnutí ukládání vybere Gemini.

Pokud změníte režim nebo jazyk během dabingu **celého videa**, automatický záznam se dokončí po dosud přehrané části a pokračuje běžný dabing od aktuálního místa. Při původní pauze se video samo nerozběhne. Aplikace o ukončení záznamu zobrazí zprávu. Nové připojení k placené službě může spotřebovat její běžné kredity.

Při přepnutí na Gemini může Chrome vyžadovat předchozí kliknutí na ikonu rozšíření, aby umožnil zachycení karty. V takovém případě se zobrazí konkrétní postup; aplikace nepřejde na jiný hlas.

## Aktualizace

1. Pokud Chrome načítá pracovní složku `youtube-dabing-cz-0.16.0`, soubory v ní už jsou aktualizované. Původní název složky se neměnil.
2. Pokud používáte jinou složku, rozbalte `youtube-dabing-cz-0.22.0.zip` do této dosavadní složky a nahraďte soubory.
3. Po dokončení případného rozpracovaného záznamu otevřete `chrome://extensions` a u rozšíření klikněte na **Obnovit**. Potom obnovte YouTube klávesou **F5**.
4. V nabídce ověřte **v0.22.0**. Nová oprávnění se nepřidávají.

## Ověření

- `test-content-modes.cjs`: skutečné DOM tlačítko v Edge, shodný výchozí režim, přepnutí Gemini → vestavěný hlas → Gemini, změna jazyka, chybějící klíč, chyba cloudové služby, poslední volba při čekajícím startu a změna režimu při přípravě celého záznamu. Cloudové služby jsou nahrazeny testovacími odpověďmi.
- `test-recording.cjs`: uložení a stažení MD, správný název a MIME typ, souběh s MP4/MP3/SRT, samostatné texty, kompatibilita se staršími záznamy a ochrana při běžícím zpracování.
- `test-srt.cjs`: Markdown zachovává i text, který časový limit vyřadí ze SRT; ověřena diakritika, odstavce, 80 vět, bezpečné zobrazení zvláštních znaků a prázdný výstup. Ukázka `test-prepis.md`.
- `test-ui.cjs`, `test-settings-ui.cjs`, `test-full-video.cjs` a syntaxe vlastních JS prošly.
- `test-native-popup.cjs`: skutečný nativní popup načteného rozšíření v headless Edge, viditelná tlačítka, posouvání, kliknutí na nastavení a opětovné otevření. Oprava smrštěné nabídky z 0.21.2 zachována. Snímky nové nabídky a nastavení byly vizuálně zkontrolovány.

Při ověřování nebyla volána placená API. Živý dabing skutečného videa ani uživatelův běžný profil Chromu nebyly v tomto kroku měněny či testovány.
