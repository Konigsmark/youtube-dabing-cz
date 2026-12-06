# YouTube Dabing by (c) FK — pokyny pro Clauda

Tato složka je jediná pracovní složka projektu. Je na sdíleném disku `D:\Claude-code`, takže se z ní pracuje stejně v soukromém i firemním profilu Windows.

## Kde začít

1. Přečti poslední oddíly `STAV.md` (deník projektu, nejnovější dole).
2. Verzi rozšíření ověř v `manifest.json`, ne v názvech složek ani v poznámkách.
3. Nový vývoj nejdřív navrhni. Měnit kód, sestavovat a instalovat až po slovu „Hobluj“.
4. Po každé dokončené změně připiš záznam do `STAV.md`.

## Co je kde

| Místo | Obsah |
|---|---|
| `manifest.json`, `src\`, `icons\` | Rozšíření pro Chrome, osobní (plná) verze. Tuto složku načítá Chrome přes „Načíst rozbalené“. |
| `android\android-dab-probe\` | Aplikace pro Android „DAB · Živý překlad“, balíček `cz.fk.dabprobe`. Hotová APK jsou v `dist\`. |
| `android\android-dab-audio-test\` | Oddělený pokus „DAB · Test zvuku“, balíček `cz.fk.dabaudiotest`. |
| `navody\` | Návody k jednotlivým verzím a skript pro návrat na 0.22.5. |
| `testy\` | Testovací a pomocné skripty z vývoje v ChatGPT, snímky obrazovek, ověřovací nahrávky. |
| `vydani\` | Vydané balíčky ZIP 0.16.1–0.22.7 a záloha před AudioWorkletem. |
| `dokumentace\` | Předání z ChatGPT, přepisy konverzací, porovnání modelů Gemini. |
| `store\`, `build-store.py`, `build-store.bat` | Sestavení verze pro Chrome Web Store. **Odpovídá verzi 0.16.0**, viz níže. |
| `PROJEKT-KONTEXT.md` | Historický popis z července 2026 (verze 0.13.6). Technické detaily Gemini v něm jsou zastaralé. |

## Na co si dát pozor

1. **Repozitář na GitHubu je veřejný** (`Konigsmark/youtube-dabing-cz`). Skript `nahrat-na-github.bat` nahraje vše, co není v `.gitignore`. Android, deník, přepisy a balíčky jsou proto z gitu vyřazené. Na GitHub neposílej nic bez výslovného pokynu.
2. **Podpisový klíč** Androidu je v `android\*\signing\`. Nečti ho, nevypisuj a nedávej do gitu. Bez něj nejde vydat aktualizace přes nainstalovanou aplikaci.
3. **Verze pro Store není aktualizovaná.** `src\offscreen.store.js`, `src\options.html`, `src\options.js` a `src\lame.min.js` zůstaly z 0.16.0 a verze 0.22.7 je nepoužívá. `build-store.py` hledá bloky kódu z 0.16.0 a na novém kódu nejspíš selže. Před vydáním do Store je potřeba ho přepracovat.
4. **Skripty v `testy\` a `navody\VRATIT-0.22.5.ps1`** počítají s původním rozložením složky (vše v jedné úrovni, rozšíření ve `youtube-dabing-cz-0.16.0`). Před spuštěním uprav cesty.
5. **API klíče** se zadávají jen v nastavení rozšíření nebo aplikace. Nikdy je nepiš do souborů v této složce.
6. Původní složka z ChatGPT na firemním OneDrivu (`ChatGPT-workspace\2026-09-14-youtube-prekladac-a-propojeni`) je jen archiv. Nepracuj v ní.

## Model Gemini

Rozšíření i obě aplikace volají `models/gemini-3.5-live-translate-preview`. Od 2. 12. 2026 existuje nástupce `gemini-4-live-translate` s volbou pevného hlasu. Podrobnosti a ceny jsou v `dokumentace\Porovnani-Gemini-Live-2026-12.docx`. Přechod zatím neproběhl.
