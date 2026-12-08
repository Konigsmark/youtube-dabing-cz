# Youtube Dabing by (c) FK — 0.23.1

Nastavení dostalo tlačítka „Uložit“ a „Zpět na video“. Sestaveno 6. 12. 2026. Dabing, hlasy ani vzhled okna rozšíření se proti 0.23.0 nemění.

## Co je nové

1. **Lišta dole v Nastavení.** Drží se u spodního okraje okna, takže je vidět i bez posouvání.
2. **„Uložit“** zapíše všechno včetně pole, do kterého ještě píšeš (dřív se klíč uložil až po kliknutí jinam). Vlevo na liště potvrdí „Uloženo ✓“ s časem. Když se uložit nepodaří, napíše „Nepodařilo se uložit: …“ a nikam neodejde.
3. **„Zpět na video“** nejdřív uloží a pak přepne na kartu s videem, ze které jsi Nastavení otevřel.
4. **„Zavřít nastavení“** je na stejném místě, když Nastavení nebylo otevřené z karty YouTube. Uloží a kartu Nastavení zavře.
5. **Automatické ukládání zůstává.** Navíc se rozepsané pole uloží samo i při přepnutí na jinou kartu.

Kulatá šipka vlevo nahoře zůstala a dělá totéž co „Zpět na video“.

## Jak ji zapnout

1. Otevři `chrome://extensions`.
2. Na kartě „Youtube Dabing by (c) FK“ klikni na kulatou šipku (obnovit). Verze má být **0.23.1**.
3. Stránku s videem na YouTube obnov klávesou F5.

Když je rozšíření načtené ze složky `D:\Claude-code\youtube-dabing-cz`, klíč i nastavení tentokrát zůstanou, protože složka je stejná. Kdyby karta po obnovení ukazovala jinou verzi, je načtená z jiné složky: klikni „Načíst rozbalené“ a vyber `D:\Claude-code\youtube-dabing-cz` (v tom případě je potřeba klíč zadat znovu).

## Test

1. Na YouTube klikni na ikonu rozšíření a otevři Nastavení.
2. Dole má být lišta s nápisem „Změny se ukládají samy.“ a tlačítky „Uložit“ a „Zpět na video“.
3. Změň třeba hlas a klikni „Uložit“. Na liště má být „Uloženo ✓“ a čas.
4. Klikni „Zpět na video“. Chrome má přepnout na kartu s videem.

## Co není ověřeno

Testy proběhly v Edge bez hlavičky: s napodobeným rozhraním Chromu a s balíčkem načteným jako skutečné rozšíření (uložení do skutečného úložiště, zavření karty tlačítkem „Zavřít nastavení“). Neověřeno zůstává:

1. Vzhled a chování ve skutečném okně Chromu.
2. „Zpět na video“ se skutečnou kartou YouTube. V testu bylo přepnutí karty napodobené; samotné přepínání je beze změny od 0.22.7.
3. Uložení při přepnutí na jinou kartu. Edge bez hlavičky kartu nikdy neskryje, proto byla událost skrytí v testu vyvolaná uměle; zápis do úložiště byl skutečný.
4. Z 0.23.0 zbývá: soubory z „Dabingu celého videa“. Že u tebe běží Gemini 4 s mužským hlasem a titulky, jsi potvrdil 6. 12. 2026.

## Návrat

Předchozí balíček je `vydani\youtube-dabing-cz-0.23.0.zip`. Návrat: rozbal ho do samostatné složky a v `chrome://extensions` ji načti přes „Načíst rozbalené“ (klíč je pak potřeba zadat znovu).
