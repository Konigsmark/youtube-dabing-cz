# Dabing CZ 0.21.1 — dostupné nastavení v samostatné kartě

## Oprava

Tlačítko ozubeného kolečka v nabídce rozšíření otevře nastavení jako běžnou aktivní kartu. Pokud už karta existuje, přepne se na ni. Aktivuje také její okno Chromu; minimalizované okno obnoví. Maximalizované okno zachová svou velikost.

V nastavení je šipka **Zpět na video**. Vrátí vás na původní kartu YouTube. Pokud jste video mezitím zavřeli, nastavení zobrazí vysvětlení. Nastavení lze otevřít také přes nabídku rozšíření v Chromu → Možnosti; při tomto přímém otevření bez původního videa se šipka nezobrazuje.

Stránka má vlastní prostor pro jazyk, Gemini klíč, titulky a další poskytovatele. Změny se ukládají automaticky a synchronizují mezi stránkou nastavení a malou nabídkou rozšíření. Každá změna zapisuje pouze upravenou hodnotu, takže starší otevřená stránka nepřepíše novější volby z jiného panelu. Samotné otevření nastavení nezahajuje ani neukončuje dabing či nahrávání.

## Jak aktualizovat

1. Pokud Chrome už používá pracovní složku `youtube-dabing-cz-0.16.0`, otevřete `chrome://extensions` a u **YouTube Dabing CZ** klikněte na **Obnovit**. Název pracovní složky zůstal původní, uvnitř je verze 0.21.1.
2. Pokud používáte rozšíření z jiné rozbalené složky, rozbalte `youtube-dabing-cz-0.21.1.zip` a aktualizujte soubory v této dosavadní složce. Potom rozšíření obnovte. Soubor `manifest.json` je přímo v kořeni ZIPu.
3. Obnovte kartu YouTube klávesou F5 a znovu otevřete nabídku rozšíření. Dole ověřte **v0.21.1**.
4. Klikněte na nastavení. Má se otevřít viditelná aktivní karta; přes šipku se vrátíte na video.

Obnovení rozšíření provádějte po dokončení a stažení rozpracované nahrávky. Změna oproti 0.21.0 nevyžaduje další oprávnění.

## Ověření

- `test-settings-navigation.cjs`: otevření a opětovné použití karty, souběžné kliknutí, aktivace okna, obnovení minimalizovaného okna, zachování maximalizace, návrat na video, zavřené video, odmítnutí zprávy z webové stránky a opakování po chybě.
- `test-settings-ui.cjs`: skutečné vykreslení v Edge/Chromium s náhradami Chrome API, desktop i šířka 360 px, přepínání poskytovatelů, průběžné ukládání, souběžná práce s oběma stránkami, chyba úložiště a její zotavení. Bez vodorovného přetečení a chyb JavaScriptu. Screenshoty vizuálně zkontrolovány.
- `test-settings-extension.cjs`: skutečné načtení rozšíření v novém odděleném profilu Edge, skutečné extension API, zpráva z tlačítka nastavení, vytvoření aktivní karty, uložení jazyka, opětovné použití karty, její přesunutí do jiného minimalizovaného okna a obnovení, návrat na video a chyba při zavřeném zdroji. Dokument YouTube byl místní testovací náhrada, bez živého překladu.
- Prošly stávající testy popupu, offscreen řízení, celého videa a syntaxe všech vlastních JS souborů.

Testy běžely v automatizovaném prohlížeči bez viditelného okna. Vaše konkrétní okno Chromu a jeho pořadí na ploše Windows nebyly vizuálně ověřeny. Rozšíření do vašeho běžného profilu nebylo nainstalováno ani publikováno.

Funkce a provozní omezení dlouhých videí, překladů názvů a exportů jsou popsány v `NAVOD-0.21.0.md`. Hlášená záměna mužského a ženského hlasu nemá touto změnou potvrzenou opravu.
