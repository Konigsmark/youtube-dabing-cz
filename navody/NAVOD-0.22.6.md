# Youtube Dabing by (c) FK — 0.22.6

## Co se změnilo

Zvuk pro MP3 nyní sbírá AudioWorklet místo zastaralého ScriptProcessorNode. Při ukončení se nejprve převezme i poslední neúplný blok zvuku a až potom se dokončí soubor. Převod na MP3 nadále provádí stejný enkodér lamejs se stejnými parametry. Není to změna hlasu ani konfigurace Gemini.

Způsob náhrady odpovídá [dokumentaci Chrome](https://developer.chrome.com/blog/audio-worklet). Nový modul je součástí rozšíření, nic se nestahuje z externí služby.

## Jak vyzkoušet

1. Dokončete případné běžící nahrávání.
2. Pracovní složka je stále `youtube-dabing-cz-0.16.0`, ale manifest nyní obsahuje **0.22.6**. Pokud Chrome načítá právě tuto složku, na stránce `chrome://extensions` u doplňku stiskněte **Obnovit**. Pokud používáte jinou složku, rozbalte do ní `youtube-dabing-cz-0.22.6.zip` a potom rozšíření obnovte.
3. Obnovte stránku YouTube klávesou F5. Ověřte verzi v nastavení a vyzkoušejte krátký dabing se záznamem.

Otevřený uživatelský Chrome nebyl při této úpravě přenačten. Staré položky v seznamu chyb mohou zůstat z předchozí verze; posuzujte nově vzniklé záznamy po obnovení.

## Návrat na 0.22.5

Kompletní ověřená záloha je ve složce **zaloha-pred-audioworklet-0.22.5**. Původní ZIP **youtube-dabing-cz-0.22.5.zip** zůstává zachován.

Pro návrat pracovní složky ukončete nahrávání a spusťte v PowerShellu z této složky:

```powershell
& '.\VRATIT-0.22.5.ps1'
```

Skript nejprve ověří zálohu pomocí SHA-256, obnoví 26 původních souborů a odstraní nový modul AudioWorklet. Poté znovu ověří obnovené soubory. Nakonec obnovte rozšíření v Chromu a stiskněte F5 na YouTube. Pokud rozšíření načítáte odjinud, použijte v jeho složce původní ZIP. Rozšíření neodinstalovávejte; nastavení, API klíče a nahrávky uložené v Chromu tento skript nemění.

## Ověření

- Testy nahrávání: všechny PCM vzorky včetně ticha a konce neúplného bloku, opakované spuštění, zastavení během přípravy, chyba načtení modulu a obnova po nedostupném procesoru. Dosavadní kontroly MP4/MP3/SRT/MD a starších uložených souborů také prošly.
- Krátký skutečný záznam v izolovaném Edge: MP4 H.264/AAC, MP3 a SRT, uložení přes OPFS, správné názvy souborů. Žádné varování ScriptProcessorNode.
- Rozšíření načtené v samostatném testovacím profilu: modul prošel skutečnými pravidly zabezpečení rozšíření, opakovaným startem a zastavením při pozastaveném AudioContextu. Ověřeny frekvence 48 a 44,1 kHz.
- FFmpeg dekódoval obraz a obě zvukové stopy; testovaný zvuk není tichý.
- Placená API ani uživatelský profil Chromu se nepoužily. Živý Gemini a dlouhé video tímto krátkým testem ověřeny nejsou.
