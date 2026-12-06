# Youtube Dabing by (c) FK — 0.22.2

## Dvě dohodnuté opravy

- Tlačítko **přímo vlevo od ikony titulků v přehrávači** má popis **Dab**. Zůstává krátký při spuštění i změně režimu. Celý název služby a jazyk se zobrazí po najetí myší. Aktivní stav dál ukazuje zvýraznění.
- Titulky se předávají ke stažení s příponou **.srt** a typem **application/x-subrip**. Původně měly obecný typ text/plain. Nový typ se použije také při stažení starších titulků uložených v rozšíření. Časování, UTF-8 text a přeložený název souboru se zachovávají.

## Aktualizace a stažení původních titulků

1. Po dokončení případného běžícího záznamu obnovte rozšíření v `chrome://extensions` a potom YouTube klávesou **F5**. Pokud Chrome používá naši pracovní složku `youtube-dabing-cz-0.16.0`, soubory v ní už jsou aktualizované. Pokud používá jinou složku, nejprve do ní rozbalte `youtube-dabing-cz-0.22.2.zip`.
2. V nabídce zkontrolujte **v0.22.2** a v přehrávači krátké **Dab** vlevo od titulků.
3. Uložené titulky stáhněte znovu tlačítkem **SRT**. Není potřeba znovu překládat video, pokud titulky dosud zůstávají uložené v rozšíření.

Příklad výsledku: `Přeložený název [cs].srt`. Již stažené soubory na disku tato aktualizace nepřejmenovává.

## Ověření

- Prošla syntaxe změněných JavaScriptů, test-content-modes.cjs, test-recording.cjs a test-srt.cjs. Ověřena poloha tlačítka přímo před CC, krátký popis ve všech stavech, výběr služby, přípona, typ souboru, nezměněný obsah starších titulků, časování a diakritika.
- Nový test-download-extension.cjs načetl skutečné rozšíření v odděleném profilu Edge a přes jeho IndexedDB, zprávy a chrome.downloads stáhl nové i starší titulky. Oba soubory skončily jako `.srt` s odpovídajícím typem a čitelným českým textem. Při opakovaném stažení prošel také přírůstek názvu `(1)` bez změny přípony.
- V testu je potlačen nativní dialog Uložit jako (`saveAs:false`); aplikace dál používá `saveAs:true`. Uživatelský dialog v běžném Chromu a konkrétní přípona `.tpp` nebyly reprodukovány. Hlášení není založené pouze na testovací náhradě chrome.downloads, ale na skutečných stažených souborech.
- Snímek ui-0.22.2-dab-cc.png byl vizuálně zkontrolován. Placená API nebyla volána, běžný profil Chromu nebyl měněn.

Technické podklady: [chrome.downloads — název souboru](https://developer.chrome.com/docs/extensions/reference/api/downloads) a [Chromium — odvozování přípony z typu souboru](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/net/base/filename_util_internal.cc). Konkrétní přepsání na `.tpp` může záviset na místním dialogu či asociacích; odstraněn byl obecný typ text/plain ze SRT exportu.
