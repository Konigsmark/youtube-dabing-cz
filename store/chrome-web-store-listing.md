# Chrome Web Store – podklady pro listing

Vše připravené k vložení do Developer Dashboardu. Vyplň, přilož screenshoty a ikonu.

---

## Základní údaje

- **Název:** YouTube Dabing CZ
- **Kategorie:** Accessibility (přístupnost) — alternativně Productivity/Tools
- **Jazyk listingu:** Čeština (primární) + Angličtina
- **Web / support:** https://github.com/Konigsmark/youtube-dabing-cz
- **Odkaz na zásady soukromí:** https://konigsmark.github.io/youtube-dabing-cz/privacy-policy.html
  *(po zapnutí GitHub Pages — viz STORE-navod.md)*

---

## Krátký popis (summary, max 132 znaků)

**CZ:** Dabuje YouTube videa do češtiny v reálném čase. Vlastní klíč, hlas přímo přes Gemini Live nebo z titulků přes Azure.

**EN:** Dub YouTube videos into Czech (and more) in real time. Your own key, audio via Gemini Live or subtitles via Azure.

---

## Podrobný popis

### CZ
YouTube Dabing CZ přidá do přehrávače tlačítko **DAB**, které video nadabuje do češtiny (a dalších 30+ jazyků).

Čtyři hlasové enginy:
• **Google Gemini Live** – skutečný dabing audio→audio, funguje i bez titulků, zachovává intonaci.
• **Microsoft Azure** – přirozené české hlasy z titulků (velkorysý free tier).
• **ElevenLabs** – neuronový hlas (placené).
• **Vestavěný hlas** – zdarma, přímo v prohlížeči.

Režim **Automaticky** zvolí levný engine, když má video titulky, jinak sáhne po Gemini.

Další funkce: zeslabení originálu během dabingu, vlastní titulek s přepisem, volitelné uložení dabingu do MP3/WAV, automatické zastavení na konci videa.

Rozšíření **nepoužívá žádný vlastní server**, neobsahuje reklamu ani analytiku a vaše API klíče zůstávají jen ve vašem prohlížeči.

### EN
YouTube Dabing CZ adds a **DAB** button to the player that dubs the video into Czech (and 30+ other languages).

Four voice engines: **Google Gemini Live** (true audio-to-audio, no subtitles needed), **Microsoft Azure** (natural Czech voices from subtitles), **ElevenLabs** (neural, paid), and a **built-in** browser voice (free). An **Automatic** mode picks the cheap engine when subtitles exist, otherwise Gemini.

Extras: duck the original audio while dubbing, an on-screen transcript caption, optional MP3/WAV export of the dub, auto-stop at the end of the video. No server of our own, no ads, no analytics; your API keys stay in your browser.

---

## Jediný účel (Single purpose)

Jediným účelem rozšíření je **dabovat/přeložit mluvené slovo videa na YouTube do zvoleného jazyka a přehrát ho uživateli**. Všechny funkce (zachycení zvuku karty, překlad, přehrání, volitelné uložení výstupního dabingu) tento účel přímo naplňují.

---

## Zdůvodnění oprávnění (permission justifications)

- **tabCapture** — Zachycení zvuku aktuální karty s videem, aby se dal přeložit v reálném čase (a volitelně uložit uživatelův dabing). Bez toho nelze dabovat obsah bez titulků.
- **offscreen** — V Manifest V3 nemá service worker přístup k audio API; překlad a přehrávání zvuku běží v offscreen dokumentu.
- **downloads** — Uložení nadabovaného audia/videa do počítače uživatele na jeho pokyn.
- **storage** — Uložení nastavení uživatele a jeho vlastních API klíčů lokálně.
- **activeTab** — Spuštění dabingu na kartě, kterou má uživatel otevřenou, po jeho kliknutí na ikonu.
- **Host permissions** (`youtube.com`, `generativelanguage.googleapis.com`, `*.tts.speech.microsoft.com`, `api.elevenlabs.io`, `translate.googleapis.com`) — Komunikace se službami, které provádějí překlad/syntézu řeči; uživatel si engine volí sám.

---

## Prohlášení o nakládání s daty (Data usage – zaškrtávátka v Dashboardu)

Rozšíření zpracovává:
- **Zvuk/obsah webu** (audio karty, text titulků) — odesílá se poskytovateli, kterého uživatel zvolí, **kvůli poskytnutí funkce** (dabing). Neshromažďujeme ho, neukládáme, neprodáváme.

Certifikace (zaškrtnout):
- ☑ Neprodávám ani nepředávám data třetím stranám nad rámec schválených použití.
- ☑ Nepoužívám ani nepředávám data pro účely nesouvisející s hlavní funkcí rozšíření.
- ☑ Nepoužívám ani nepředávám data k určování bonity ani pro půjčky.

Nesbírá: osobní údaje, zdravotní údaje, finanční údaje, autentizační údaje (kromě uživatelových API klíčů uložených lokálně), polohu, historii prohlížení.

---

## Screenshoty (doporučení)

Nahraj 1–5 obrázků **1280×800** (nebo 640×400). Návrhy:
1. YouTube přehrávač s tlačítkem **DAB** a běžícím dabingem + vlastní titulek.
2. Popup rozšíření – základní pohled (Spustit dabing, jazyk, rychlost).
3. Popup – rozšířené nastavení s výběrem enginu (Automaticky/Gemini/Azure/…).
4. (volitelně) uložený MP3 soubor dabingu.

Malá propagační dlaždice: **440×280** (volitelné, ale doporučené).
