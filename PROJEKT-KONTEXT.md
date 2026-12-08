> **Historický dokument (červenec 2026, verze 0.13.6).** Aktuální stav je v `STAV.md` a v `CLAUDE.md`; rozšíření je ve verzi 0.23.1.

# YouTube Dabing CZ — kontext projektu (handoff pro pokračování)

> Vlož tento soubor (nebo jeho obsah) do nového vlákna, ať má asistent celý kontext.
> Aktuální verze: **0.13.6**. Repozitář: https://github.com/Konigsmark/youtube-dabing-cz

## Co to je
Chrome rozšíření (Manifest V3), které **dabuje YouTube videa do češtiny**. Vedle tlačítka
titulků (CC) je tlačítko **DAB**. Podporuje 4 hlasové enginy; vlajkový je **Google Gemini Live**
(skutečný real‑time dabing audio→audio).

## Hlasové enginy (v nastavení, pořadí Google/Azure/ElevenLabs/Jakub)
1. **Gemini Live** – model `gemini-3.5-live-translate-preview` přes Gemini Live API (WebSocket).
   Zvuk karty → 16k PCM → Google → zpět 24k český hlas. Nepotřebuje titulky. Placené (preview),
   vyžaduje Gemini API klíč (aistudio.google.com/apikey). **Toto je hlavní, funkční a odladěné.**
2. **Azure** – Microsoft Natural (cs-CZ-VlastaNeural/AntoninNeural), REST, klíč+region, free tier 500k/měs.
3. **ElevenLabs** – neuronový hlas, klíč, placené. (Volume normalizace + rychlost doladěny.)
4. **Vestavěný (Jakub)** – Web Speech API, zdarma.
> Enginy 2–4 čtou zobrazené **titulky** (nutné mít CC zapnuté, případně auto‑překlad do ČJ).
> Engine 1 (Gemini) čte přímo zvuk – titulky nepotřebuje.

## Klíčové funkce
- Tlačítko **DAB** v přehrávači + v řádku akcí + plovoucí fallback.
- **Zeslabení originálu** během dabingu (default 20 %, přes player API + hlídání).
- **Vlastní titulek** (jen Gemini): žlutý, 2 řádky, věty rolují (nová nahoře), dlouhé se zalomí.
- **Nahrávání do souborů** (jen Gemini, přes tabCapture + offscreen MediaRecorder):
  VIDEO `.webm` (obraz+CZ zvuk) a/nebo AUDIO `.wav` (jen dabing, časově sedící pro střih).
  Název souboru = `Název videa-dabing.webm/.wav` (sanitizované znaky). Ušetří opakované platby.
- **Nastavení celé v popupu**: základ (Spustit dabing, jazyk, rychlost) + „Další nastavení →"
  rozbalí vše inline, „← Zpět" zpět. (Samostatná stránka options.html existuje taky.)

## Architektura / soubory (src/)
- `content.js` – tlačítka, čtení titulků (slovní překryv → jen nová slova), fronta promluv,
  cloud přehrávání s **kompresorem + RMS normalizací hlasitosti** a **rychlostí** (playbackRate,
  zachovaná výška), titulkový overlay, řízení Gemini enginu, ducking přes inject.
- `background.js` – service worker: řízení Gemini (chrome.tabCapture.getMediaStreamId, offscreen
  dokument, start/stop), volání Azure/ElevenLabs (fetch), relay statusů.
- `offscreen.js` – zachyt zvuku (a volitelně obrazu) karty, downsample 16k, **WebSocket do Gemini
  Live** (setup s translationConfig + outputAudioTranscription), přehrání 24k, **nahrávání** video
  (MediaRecorder) a audio (WAV z output tapu), pojmenování souborů.
- `inject.js` – běží v kontextu stránky: ovládá hlasitost přehrávače (player.setVolume) pro ducking.
- `popup.html/js` – kompletní UI (základní + rozšířený pohled).
- `options.html/js` – samostatná stránka nastavení (stále funkční).
- `content.css`, `ui.css`, `icons/`, `manifest.json`.

## Gemini Live – technické detaily (ověřené z dokumentace)
- WS: `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=KLIC`
- setup: `{ model:"models/gemini-3.5-live-translate-preview", outputAudioTranscription:{},
  generationConfig:{ responseModalities:["AUDIO"], translationConfig:{ targetLanguageCode:"cs", echoTargetLanguage:false } } }`
  (POZOR: `inputAudioTranscription` uvnitř generationConfig API odmítá – nedávat.)
- vstup: `{ realtimeInput:{ audio:{ data:base64PCM16, mimeType:"audio/pcm;rate=16000" } } }`, 100ms chunky, 16k mono LE.
- výstup: `serverContent.modelTurn.parts[].inlineData.data` = base64 24k PCM16; přepis v `serverContent.outputTranscription.text`.
- **tabCapture vyžaduje `activeTab`** → Gemini dabing spouštět přes **ikonu rozšíření (popup)**, ne
  jen tlačítkem na stránce (jinak „Extension has not been invoked").
- Offscreen po stopu **nezavírat hned** (jinak se neuloží nahrávka); zavírá se až při dalším startu.

## Náklady Gemini Live
Vstup ~$0,0053/min, výstup ~$0,0315/min → ~$0,037/min → **hodina ≈ $2 (~50 Kč)**.
Spotřeba: Google AI Studio → Usage (tokeny, ~15 min zpoždění) / Spend (útrata, až 24 h zpoždění).
Projekt s klíčem doplňku = **„Franta"** (model v grafech „Živý překlad Gemini 3.5").

## Instalace / test
1. `chrome://extensions` → Režim pro vývojáře → **Načíst rozbalené** →
   `D:\OneDrive\Dokumenty\Claude\Projects\AI překladač (c) FK\youtube-dabing-cz`
2. Po každé změně **↻ Načíst znovu**; ověř číslo verze na dlaždici.
3. Gemini: v popupu vlož Gemini klíč, spusť přes ikonu → DAB.

## Nahrávání na GitHub (push)
- Skript `nahrat-na-github.bat` (ve složce): zkopíruje projekt mimo OneDrive do
  `%USERPROFILE%\Projects\youtube-dabing-cz`, commit, push. Log v `push-log.txt`.
- **Důležité – bezpečnost:** ve složce je `YT API Youtube.txt` s API klíčem. Je v `.gitignore`
  a skript ho z repa vyřazuje (GitHub push protection ho jinak blokuje). Klíče NIKDY necommitovat!
- Skript staví „čistý commit" nad origin/main (`git reset --soft origin/main`), aby se omylem
  přidané klíče nedostaly do historie.

## Zálohy (restore pointy)
`..\_zalohy\`:
- `v0.9.2-funkcni` – varianta jen přes titulky (bez tabCapture).
- `v0.10.3-gemini-funkcni` – první funkční Gemini audio→audio.
- `v0.13.6-funkcni` – aktuální (dabing + titulky + nahrávání + UI).

## Známá omezení
- Gemini dabing (i nahrané video) má proti obrazu **pár vteřin zpoždění** (model překládá s odstupem).
- Nahrávky jsou **WebM/WAV**; na MP4 převod v HandBrake/VLC, WAV čte každý střihový SW.
- ElevenLabs/Azure vyžadují zapnuté titulky (CC) + případně auto‑překlad.

## Nápady na pokračování (nedodělané / diskutované)
- MP3 export audia přímo v doplňku (potřeba JS MP3 enkodér, např. lamejs).
- Vypínač ukládacího dialogu (rovnou do Stažených).
- Doladění kompresoru/normalizace hlasitosti (cílová úroveň RMS 0.12).
- Snížení latence Gemini / lepší synchronizace nahraného videa se zvukem.
- Příprava balíčku pro **Chrome Web Store** (ikony, popis, zásady, oprávnění).
- Otestovat ElevenLabs engine do detailu (zatím jen zběžně).

## Prostředí
Windows, OneDrive složka projektu, Chrome. Push jde přes .bat (desktop automatizace občas bojuje
o fokus s Chrome – pak stačí .bat spustit dvojklikem).
