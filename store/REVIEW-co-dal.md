# Po odeslání do Chrome Web Store – co dál

## Kdy přijde odpověď
Revize obvykle trvá **pár hodin až několik dní**. Výsledek přijde e-mailem a je vidět
i v Developer Dashboardu (stav položky).

## Když je SCHVÁLENO ✅
- Rozšíření se zveřejní (u „Public" se objeví ve vyhledávání, u „Unlisted" jen přes odkaz).
- Odkaz na položku najdeš v dashboardu – můžeš ho sdílet.
- **Vydání aktualizace:** zvyš `version` v `manifest.json` → vytvoř nový ZIP (jen manifest+src+icons)
  → v dashboardu **Balíček → Nahrát nový balíček** → **Odeslat ke kontrole**.

## Když je ZAMÍTNUTO ❌ – nejčastější důvody a řešení
1. **Stahování/ukládání YouTube videa** (funkce „Nahrávat VIDEO").
   → Nejbezpečnější: ve veřejném buildu **video vypnout** (nech jen audio) a v popisu ho nezmiňovat.
     Video si necháš ve své lokální verzi. Audio (tvůj vygenerovaný dabing) je v pořádku.
2. **Nedostatečné zdůvodnění oprávnění.**
   → Doplň konkrétnější větu k danému oprávnění (viz store/chrome-web-store-listing.md).
3. **Chybí/nefunkční zásady soukromí.**
   → Ověř, že URL github.io žije a je vyplněná v Privacy practices.
4. **Metadata / kvalita popisu (keyword spam).**
   → Uprav popis, ať je přirozený a bez opakování klíčových slov.
5. **Remote code.**
   → Potvrď „Nepoužívám vzdálený kód" (platí – veškerý JS je v balíčku).

## Jak reagovat na zamítnutí
1. Přečti přesný důvod v e-mailu / dashboardu.
2. Oprav příčinu v kódu nebo v listingu.
3. Pokud se měnil kód: zvyš `version`, vytvoř nový ZIP, nahraj.
4. **Odeslat ke kontrole** znovu. Na e-mail od revize lze i odpovědět s vysvětlením (odvolání).

> Tip: drobná zamítnutí (formulace oprávnění, popis) bývají rychlá na opravu. Kvůli nahrávání
> videa se připrav na variantu „vypnout video pro Store".
