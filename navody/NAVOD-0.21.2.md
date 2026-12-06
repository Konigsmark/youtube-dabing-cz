# Dabing CZ 0.21.2 — oprava nabídky zmenšené na úzký pruh

## Příčina a oprava

Na zaslaném snímku byla vidět jen horní část nabídky pod ikonou rozšíření. Stejnou chybu se podařilo zopakovat přímo v nativním popupu skutečně načteného rozšíření: výška byla pouze **25 px**, tělo také 25 px a všechna hlavní tlačítka ležela mimo viditelnou oblast. Při měřítku Windows 125 % to odpovídá přibližně 31 pixelům na snímku.

CSS mělo kořenový prvek `html` vyňatý z běžného rozložení (`position: fixed`) a výšku navázanou na dosud neurčený viewport. Chrome [automaticky odvozuje velikost nabídky z jejího obsahu](https://developer.chrome.com/docs/extensions/reference/api/action#popup). Tato kombinace v nativní nabídce vedla ke kolapsu rozměrů. Předchozí testy stránky v běžné kartě tento způsob určování velikosti neprověřovaly.

Verze 0.21.2 ponechává kořen stránky v běžném rozložení a stanoví požadované rozměry 440 × 600 px. Tělo se přizpůsobí dostupné výšce a prostřední obsah lze posouvat. Tlačítko nastavení a spodní stavový řádek zůstávají přístupné. Samostatná karta nastavení z verze 0.21.1 zůstává zachována a má šířku podle okna prohlížeče.

## Aktualizace

1. Pokud Chrome načítá naši pracovní složku `youtube-dabing-cz-0.16.0`, soubory už obsahují opravu. V `chrome://extensions` u **YouTube Dabing CZ** klikněte na **Obnovit**.
2. Pokud máte rozšíření v jiné složce, rozbalte **youtube-dabing-cz-0.21.2.zip** do dosavadní složky rozšíření a nahraďte soubory. Potom klikněte na **Obnovit** v `chrome://extensions`.
3. Obnovte kartu YouTube klávesou **F5** a klikněte na ikonu rozšíření. Ve spodním řádku má být **v0.21.2**.
4. Nabídka má být dostupná v celé výšce. Ozubené kolečko otevře nastavení v aktivní kartě; šipka v nastavení vrací na původní video.

Aktualizaci proveďte po dokončení a stažení případné rozpracované nahrávky. Nejsou přidávána žádná oprávnění. Soubory pracovního projektu jsou aktualizované; váš běžný profil Chromu nebyl v této relaci ovládán.

## Ověření

- Před opravou: skutečný nativní popup přes `chrome.action.openPopup()` v odděleném headless Edge měl 360 × 25 px. Snímek `ui-0.21.1-native-popup-bug.png` a výchozí režim `test-native-popup.cjs --baseline` zachycují měření.
- Po opravě: ve stejném omezeném testovacím prostředí měl popup 455 × 514 px včetně prostoru přidaného prohlížečem pro posuvník. Výška těla byla 514 px, hlavní posuvná oblast 417 px; nastavení, akce celého dabingu i spodní stavový řádek byly uvnitř viditelné oblasti. Požadovanou výšku 600 px prohlížeč omezil podle dostupného prostoru.
- `test-native-popup.cjs` kontroluje přímo cíl typu nativní popup, jeho skutečnou velikost, posouvání obsahu, dostupnost záhlaví/zápatí, skutečný klik myší na nastavení, aktivní kartu i okno nastavení a opětovné otevření popupu. Test prošel. Test používá místní náhradu dokumentu YouTube, bez volání Gemini.
- Prošly také `test-ui.cjs`, `test-settings-ui.cjs` a `test-settings-navigation.cjs`. Nezjištěno vodorovné přetečení ani chyby JavaScriptu. Funkce překladu a nahrávání nebyly touto změnou upravovány.
- Opravený nativní popup byl vizuálně zkontrolován na snímku `ui-0.21.2-native-popup.png`. Není to kontrola uživatelova viditelného okna Chromu na ploše Windows.

Pracovní zdroje zůstávají ve složce s původním názvem `youtube-dabing-cz-0.16.0`; rozhodující je verze **0.21.2** v manifestu a nabídce.
