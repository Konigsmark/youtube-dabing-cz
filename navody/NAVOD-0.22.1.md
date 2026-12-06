# Youtube Dabing by (c) FK — 0.22.1

## Krátké tlačítko pod videem

Tlačítko v řádku akcí pod videem má vždy popis **Dab**, včetně spuštěného dabingu a přepínání režimů. Celý název zvolené služby, cílový jazyk a akce jsou v nápovědě po najetí myší. Aktivní stav dál ukazuje barva tlačítka a informace pro čtečku obrazovky.

## Zjištění k ženskému a mužskému hlasu

Hlášený scénář: spuštění **Dabingu celého videa** z nabídky rozšíření, žena v originálu, mužský překlad; po pauze a pokračování ženský překlad.

Kontrola současného kódu ukázala:

- Běžný i celý dabing Gemini používají stejný model a nastavení překladu. Celý režim nemá zvlášť nastavený mužský hlas.
- Uživatelská pauza a pokračování nepřepínají hlas ani znovu nespouštějí Gemini. Zachytávání zvuku pokračuje ve stávajícím spojení. Samostatná obnova spojení při síťovém výpadku je jiný mechanismus.
- Google mezi [omezeními Live Translate](https://ai.google.dev/gemini-api/docs/live-api/live-translate#limitations) uvádí nesprávné přiřazení pohlaví hlasu podle začátku řeči a změny hlasu po delších pauzách. To odpovídá pozorování uživatele; bez záznamu konkrétní relace to není potvrzená příčina.

**Verze 0.22.1 záměnu hlasu neopravuje.** Placené API ani dabing skutečného videa nebyly při tomto kroku spuštěny. Automatická pauza nebo restart nemají prokázaný účinek, proto nebyly přidány.

### Návrh k další domluvě

Pro kontrolu nad výsledným hlasem lze navrhnout režim s ručně zvoleným ženským nebo mužským hlasem a samostatným převodem přeloženého textu na řeč. U celého videa by vyžadoval úpravu nahrávání a synchronizace. Současný Live Translate nemá v dokumentaci doloženou volbu pro vynucení pohlaví hlasu; nelze ji bezpečně odvodit z nastavení jiných modelů Gemini.

Před případnou implementací je potřeba domluvit konkrétní službu, cenu a chování hlasu. Platí pravidlo uživatele: nejdřív domluva, potom výslovné **Hobluj**.

## Aktualizace

1. Pokud Chrome načítá pracovní složku `youtube-dabing-cz-0.16.0`, zdrojové soubory už jsou aktualizované. Název složky zůstal původní.
2. Pokud používáte jinou složku, rozbalte do ní `youtube-dabing-cz-0.22.1.zip` a nahraďte soubory.
3. Po dokončení rozpracovaného záznamu obnovte rozšíření v `chrome://extensions` a potom YouTube klávesou **F5**.
4. V nabídce zkontrolujte **v0.22.1** a pod videem tlačítko **Dab**.

## Ověření

- Kontrola syntaxe `src/content.js` prošla.
- `test-content-modes.cjs` prošel v headless Edge: kliknutí na krátké tlačítko spouští vybraný režim; popis zůstává krátký při změnách režimu a jazyka, aktivaci i čekajícím startu. Nápověda a stav přístupnosti odpovídají aktuální službě. Prošly také dosavadní kontroly chyb a přepínání.
- Snímek `ui-0.22.1-dab-button.png` byl vizuálně zkontrolován. Prohlížečové testy používají místní stránku a náhrady služeb, nikoli živé YouTube/Gemini. Uživatelský profil Chromu nebyl přenačten.

Funkce a exporty z 0.22.0 jsou popsané v `NAVOD-0.22.0.md`.
