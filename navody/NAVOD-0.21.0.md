# Dabing CZ 0.21.0 — dlouhá videa a přeložené názvy souborů

## Co se změnilo
- Celý dabing přijímá i videa delší než 29 minut. Odstraněno časové ukončení po 30 minutách a objemové ukončení při 512 MB.
- Video a zvuk se zapisují průběžně na místní disk do soukromého úložiště rozšíření (OPFS). Celý soubor se nehromadí v poli v paměti. MP3 se zapisuje po malých dávkách. Fronta čekající na zápis je omezená na 64 MB; při selhání nebo zahlcení disku se zobrazí chyba.
- Pro Gemini přidáno zmenšování kontextu a obnovení relace pomocí serverového tokenu. Pokud služba odmítne tato volitelná pole, aplikace zkusí běžné nové spojení. Při obnově spojení se celé video pozastaví a pak se pokračuje. Krátký výpadek vstupu je vyrovnáván frontou; dlouhé výpadky jsou hlášeny jako přerušení. Uživatelskou pauzu obnovení automaticky neruší.
- Originální název načtený ze stránky YouTube se před zahájením přeloží do zvoleného jazyka přes Gemini 3.5 Flash se stejným API klíčem. Přeložený základ názvu je shodný pro MP4, MP3 i SRT. Složky a neplatné znaky se z názvu odstraní; čeština a ostatní Unicode znaky se zachovají.

Příklad: How does the universe work? → Jak funguje vesmír [cs].mp4, Jak funguje vesmír [cs].mp3 a Jak funguje vesmír [cs].srt.

## Aktualizace
Rozbalte youtube-dabing-cz-0.21.0.zip. V chrome://extensions načtěte složku s manifest.json (Režim pro vývojáře → Načíst rozbalené). Pokud už používáte pracovní složku youtube-dabing-cz-0.16.0, u rozšíření klikněte na Obnovit. Potom obnovte kartu YouTube. Verze v nabídce má být 0.21.0.

Přidáno oprávnění unlimitedStorage pro rozsáhlé místní nahrávky; prohlížeč může při aktualizaci vyžadovat jeho potvrzení. Nejde o neomezenou kapacitu fyzického disku. Ukládání do zvolené složky počítače probíhá až při kliknutí na MP4/MP3/SRT. Než začnete s novou verzí, stáhněte si případnou důležitou poslední nahrávku.

## Použití
Zvolte cílový jazyk a spusťte „Dabing celého videa“. Video počká na překlad názvu a připravenost Gemini, pak běží od začátku. Po konci se dokončí soubory a nabídnou ke stažení. Běžný Gemini bez nahrávání nadále umožňuje samostatné SRT s přeloženým názvem.

Při chybě překladu názvu se spuštění zastaví s vysvětlením. Klíč musí mít kromě Live Translate přístup ke Gemini 3.5 Flash; překlad názvu je další malý API požadavek. Aplikace nepředstírá přeložený název použitím původního textu jako tichého náhradního řešení.

## Provozní omezení
Zpracování stále běží v reálném čase. Musí zůstat otevřený prohlížeč a karta a počítač nesmí usnout. Potřebujete volné místo na disku a dostupný limit Googlu. Zápis média používá přibližně 2,5 Mbit/s pro obraz plus zvuk; skutečná velikost se může lišit.

Reklamy, změna videa a přetočení zůstávají důvodem pro přerušení automatického režimu. Při pádu prohlížeče nebo nedokončeném záznamu není slíbeno obnovení rozpracované nahrávky. Výpadek sítě může ztratit část rozpracovaného výstupu služby; nové připojení bez tokenu může změnit hlas. Záměna ženského/mužského hlasu modelu není touto verzí prokazatelně odstraněna.

Přeložené SRT zůstává časované přibližně k přehrávanému překladu. Staré nahrávky z IndexedDB jsou nadále dostupné. Další dokončená nahrávka nahradí předchozí; při samostatném SRT předchozí video a zvuk zůstávají zachované.

## Co bylo ověřeno
- Skutečný průběžný zápis 520 MiB do OPFS v Edge/Chromium; soubor měl správnou velikost a fronta byla prázdná. Testovací data po kontrole odstraněna.
- Skutečná nahrávka přibližně 2,4 sekundy: canvas jako obraz, testovací tón jako zvuk. MediaRecorder vytvořil H.264 + AAC v MP4, lamejs MP3 a export SRT. Všechny požadavky na stažení měly totožný přeložený název. FFmpeg dekódoval MP4 při zachování původní časové základny (passthrough / enc_time_base demux) i MP3 bez chyby. Výchozí časová základna null výstupu původně hlásila zaokrouhlené duplicitní DTS; nejde o ověření živé synchronizace YouTube.
- Řídicí test přijal dvouhodinové video a ověřil pauzu/pokračování při obnově spojení. Nešlo o skutečné dvouhodinové přehrávání.
- Testy překladu názvu: cílový jazyk, přeložený název, bezpečné znaky pro Windows, diakritika, prázdná odpověď a HTTP chyba. Odpověď Googlu je v testu nahrazená; živý překlad názvu nebyl volán.
- Testy obnovení relace a fronty vstupu, nahrávání/SRT včetně starších souborů, UI přes Playwright a syntaxe všech vlastních JS prošly.
- Dlouhá živá relace Gemini a skutečné YouTube video nebyly otestovány od začátku do konce.

## Reference
- https://ai.google.dev/gemini-api/docs/live-api/session-management
- https://ai.google.dev/gemini-api/docs/generate-content/whats-new-gemini-3.5
