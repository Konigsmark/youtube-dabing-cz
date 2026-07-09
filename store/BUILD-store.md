# Jak vyrobit verzi pro Chrome Web Store

Osobní (plná) verze v kořeni projektu má i **nahrávání do souboru**. Do Store ale nesmí –
Google zakazuje ukládání/stahování obsahu YouTube. **Store verze se generuje automaticky z osobní.**

## Postup
1. Uprav a otestuj osobní verzi jako obvykle. Před vydáním zvyš `version` v `manifest.json`.
2. Spusť **build-store.bat** (dvojklik). Vytvoří:
   - `build/store/` – čistá Store verze,
   - `build/youtube-dabing-cz-STORE-<verze>.zip` – tenhle ZIP nahraješ do Chrome Web Store.
3. Dashboard → Balíček → Nahrát nový balíček → vyber ZIP → Odeslat ke kontrole.

## Co skript odebere
- oprávnění `downloads` a host `translate.googleapis.com`,
- `src/lame.min.js` (MP3 enkodér),
- samostatnou stránku `options.html` / `options.js`,
- vymění `offscreen.js` za live-only šablonu `src/offscreen.store.js`,
- vyhodí z popupu i z content/background veškerou logiku nahrávání.

## Když výrazně změníš nahrávací kód
Skript hledá konkrétní bloky; když je hodně přepíšeš, nahlásí „nenalezen blok“ a ten kus
neodebere. Pak uprav odpovídající řetězec v `build-store.py`. A když měníš logiku
Gemini/přehrávání v `offscreen.js`, promítni to i do šablony `src/offscreen.store.js`.

## Vyžaduje
Python 3 (Windows: z python.org). Skript používá jen standardní knihovnu.
