# Youtube Dabing by (c) FK — 0.22.5

Tlačítko přímo vlevo od titulků YouTube znovu zobrazuje **původní ikonku reproduktoru + Dab**.

Příčina byla ověřena přímo v uživatelově Chromu: nové ovládání YouTube přidávalo SVG vnitřní odsazení 12 px z každé strany. V prostoru širokém 25 px tak zbýval pouze 1 px pro kresbu. Rozšíření nyní pro vlastní ikonku výslovně nastavuje rozměr 25 × 25 px a nulové odsazení. Původní SVG se nemění a vlnky si zachovávají obrys i při aktivním dabingu.

## Aktualizace

Po dokončení případného záznamu obnovte rozšíření v `chrome://extensions` a YouTube klávesou **F5**. Pokud Chrome používá pracovní složku `youtube-dabing-cz-0.16.0`, soubory už jsou aktualizované. Při jiné načítané složce do ní nejprve rozbalte `youtube-dabing-cz-0.22.5.zip`. V nabídce ověřte **v0.22.5**.

V právě otevřené kartě YouTube byla oprava rozměrů navíc zobrazena dočasným stylem, aby šla ověřit bez znovunačtení videa. Po přenačtení ji musí dodat aktualizované rozšíření.

## Ověření

- Skutečný Chrome: před opravou šířka kresby reproduktoru 0,25 px, po opravě 6,25 px; plocha SVG opět 25 px. Původní reproduktor a text Dab vizuálně potvrzeny ve skutečném ovládání vlevo od CC.
- Prošel test-content-modes.cjs s přidaným pravidlem pro odsazení SVG z YouTube. Kontroluje viditelnost kresby, zachování obrysu vlnek, popis, umístění a dosavadní přepínání režimů.
- Placené API nebylo spuštěno. Balíček zachovává předchozí odkazy pro API klíče a exporty.
