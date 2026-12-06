# Youtube Dabing by (c) FK — 0.22.3

V nastavení pod polem **Google API klíč** je nový odkaz **Získat API klíč ↗**. Otevře [obecnou stránku Google AI Studio](https://aistudio.google.com/api-keys) v nové kartě. Není vázaný na konkrétní projekt. Vytvořený klíč pak vložte do pole v nastavení.

## Aktualizace

Pokud Chrome načítá pracovní složku `youtube-dabing-cz-0.16.0`, soubory už jsou aktualizované. Po dokončení případného dabingu obnovte rozšíření v `chrome://extensions` a znovu otevřete nastavení; zápatí ukáže **v0.22.3**. Pokud používáte jinou složku, nejprve do ní rozbalte `youtube-dabing-cz-0.22.3.zip`.

## Ověření

Jednorázová kontrola v odděleném headless Edge ověřila kliknutí a otevření přesné adresy v nové kartě. Zobrazení bylo vizuálně zkontrolováno také při šířce 360 px. Cílová stránka byla v této kontrole nahrazena místní odpovědí; skutečnou adresu předtím potvrdil odkaz z oficiální dokumentace Google. Nebyla volána placená API ani měněn běžný profil Chromu.
