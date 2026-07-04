# Návod: publikace do Chrome Web Store

## 1) Zveřejni zásady soukromí (privacy policy)
Store vyžaduje veřejnou URL. Nejjednodušší přes GitHub Pages:
1. Na GitHubu v repu → **Settings → Pages**.
2. **Source:** Deploy from a branch → Branch: `main`, složka `/ (root)` → Save.
3. Po chvíli bude dostupné: `https://konigsmark.github.io/youtube-dabing-cz/privacy-policy.html`
4. Tuhle URL vlož v Dashboardu do pole **Privacy policy**.
   *(soubor `privacy-policy.html` už je v kořeni repa; stačí, aby prošel push.)*

## 2) Balíček k nahrání (.zip)
Do ZIPu patří JEN samotné rozšíření, ne celý repo. Zabal:
- `manifest.json`
- složku `src/` (vč. `lame.min.js`, `capture-worklet.js`)
- složku `icons/`

NEzabaluj: `.git`, `store/`, `privacy-policy.html`, `README.md`, `PROJEKT-KONTEXT.md`,
`*.bat`, `push-log.txt`, `YT API Youtube.txt`, zálohy.

> Tip: ověř, že v ZIPu není žádný soubor s API klíčem.

## 3) Před nahráním zkontroluj manifest
- `version` je vyšší než minule (teď 0.15.0).
- `name`, `description`, `icons` (16/48/128) sedí.
- Oprávnění odpovídají zdůvodnění v listingu.

## 4) Developer Dashboard
1. https://chrome.google.com/webstore/devconsole (jednorázový poplatek $5, pokud ještě nemáš účet vývojáře).
2. **New item** → nahraj ZIP.
3. Vyplň **Store listing** (texty z `chrome-web-store-listing.md`), přilož screenshoty + ikonu.
4. **Privacy practices**: vlož URL zásad, vyplň zdůvodnění oprávnění a data-disclosure (viz listing).
5. **Single purpose**: vlož text z listingu.
6. Odešli ke kontrole (**Submit for review**). Schválení bývá hodiny až pár dní.

## 5) Riziko nahrávání videa
Do veřejné verze **nech „Nahrávat VIDEO" vypnuté** (default je vypnuto). Google zakazuje
stahování YouTube videa; přítomnost funkce jako opt-in bývá menší riziko než ji mít zapnutou/propagovanou,
ale nejbezpečnější pro schválení je o ní v popisu nemluvit. Audio (tvůj vygenerovaný dabing) je v pořádku.

## 6) Aktualizace do budoucna
Novou verzi = zvýšit `version` v manifestu → nový ZIP → v Dashboardu **Package → Upload new package** → Submit.
