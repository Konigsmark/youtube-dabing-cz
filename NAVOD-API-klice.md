# Návod: jak získat API klíče pro YouTube Dabing CZ

Rozšíření umí dabovat čtyřmi enginy. **Vestavěný hlas** funguje hned a zdarma bez klíče.
Ostatní tři enginy potřebují vlastní API klíč (zadává se v rozšíření, zůstává jen ve tvém
prohlížeči a nikam se neposílá kromě dané služby).

Který engine potřebuje co:

| Engine | Klíč | Cena | Kdy ho použít |
|---|---|---|---|
| **Vestavěný (Jakub)** | — | zdarma | Rychlé, bez nastavení. Kvalita základní. |
| **Google Gemini Live** | Gemini API klíč | placené (~50 Kč/h) | Nejlepší – dabing audio→audio, i bez titulků. |
| **Microsoft Azure** | klíč + region | zdarma 0,5 mil. znaků/měs | Levné české hlasy z titulků. |
| **ElevenLabs** | API klíč | zdarma 10 000 kreditů/měs | Neuronový hlas; free tier bez komerčního užití. |

> **Kam klíč vložit:** klikni na ikonu rozšíření → **Další nastavení →** → vyber **Hlasový engine** → objeví se pole pro klíč.

---

## 1) Google Gemini (vlajkový engine)

Gemini Live překládá přímo zvuk na zvuk, nepotřebuje titulky. Je **placený** (preview),
orientačně ~$0,037/min ≈ **50 Kč/hodinu**. Ideální je proto dabing jednou nahrát (viz „Nahrávat audio").

1. Otevři **https://aistudio.google.com/apikey** a přihlas se účtem Google.
2. Klikni **Create API key** (Vytvořit klíč API).
3. Vyber existující projekt Google Cloud, nebo nech vytvořit nový.
4. Zkopíruj vygenerovaný klíč (začíná `AIza…`).
5. V rozšíření: **Další nastavení → engine „Google (Gemini Live)" → Gemini API klíč** → vlož.
6. **Placení:** Gemini Live (preview) vyžaduje účet s fakturací. Pokud dabing hlásí chybu
   kvůli limitu, zkontroluj/aktivuj fakturaci v Google AI Studio / Google Cloud.
7. Útratu sleduješ v **Google AI Studio → Usage / Spend** (data se zpožďují až o 24 h).

> **Spouštění Gemini:** dabing spouštěj přes **ikonu rozšíření (popup)**, ne jen tlačítkem
> na stránce – kliknutí na ikonu udělí právo zachytit zvuk karty.

---

## 2) Microsoft Azure (levné české hlasy)

Azure má **trvale bezplatný tarif F0**: **0,5 milionu znaků měsíčně** neuronového hlasu
(≈ 10 h řeči), který každý měsíc naskočí znovu. Čte zobrazené titulky, takže je musíš mít
zapnuté (CC), ideálně s automatickým překladem do češtiny.

1. Přihlas se do **https://portal.azure.com** (případně si vytvoř bezplatný účet – při registraci
   může chtít ověřit kartu, ale F0 tarif se neúčtuje).
2. Nahoře klikni **Create a resource** (Vytvořit prostředek) → vyhledej **Speech** → **Create**.
3. Vyplň:
   - **Subscription** a **Resource group** (klidně nová),
   - **Region** – zvol si blízký, např. **West Europe** (do rozšíření pak dáš `westeurope`),
   - **Name** – libovolné,
   - **Pricing tier** – vyber **Free F0**.
4. Dokonči **Review + create → Create** a počkej na nasazení.
5. Otevři vytvořený prostředek → v levém menu **Keys and Endpoint** (Klíče a koncový bod).
6. Zkopíruj **KEY 1** a **Location/Region** (např. `westeurope`).
7. V rozšíření: **Další nastavení → engine „Microsoft Natural přes Azure"** →
   **Azure klíč** = KEY 1, **Region** = např. `westeurope`, **Hlas** = Vlasta nebo Antonín.

> Pozn.: Azure hlasy jsou **české** – pro jiný cílový jazyk se hodí spíš Gemini.

---

## 3) ElevenLabs (neuronový hlas)

Free tarif dává **10 000 kreditů měsíčně** (≈ 10 minut hlasu modelem Multilingual v2).
Free tarif **nezahrnuje komerční užití** a vyžaduje uvedení ElevenLabs u veřejného obsahu.
Čte titulky (nutné mít CC zapnuté).

1. Zaregistruj se / přihlas na **https://elevenlabs.io**.
2. Vpravo nahoře klikni na svůj profil → **API Keys** (nebo *Settings → API Keys*).
3. Klikni **Create API Key**, pojmenuj a **zkopíruj** klíč (ukáže se jen jednou).
4. V rozšíření: **Další nastavení → engine „ElevenLabs"** → vlož **klíč** → tlačítko
   **Načíst** stáhne seznam hlasů → vyber hlas a případně model.

---

## Bezpečnost klíčů (důležité)

- Klíče se ukládají **lokálně** ve tvém prohlížeči (`chrome.storage`) a posílají se **jen**
  příslušné službě (Google / Azure / ElevenLabs). Autor rozšíření je nevidí.
- **Nikdy klíč nikam nevkládej veřejně** (GitHub, screenshoty, fóra). Kdo ho má, může
  utrácet na tvůj účet.
- Když klíč unikne, **zneplatni ho** (revoke) v příslušné konzoli a vytvoř nový.
- Doporučení: u placených služeb si nastav **limit útraty / upozornění**.

## Který engine zvolit?

Nech engine na **Automaticky**: má-li video české (nebo přeložitelné) titulky, použije levné
Azure/vestavěný hlas; když titulky nejsou nebo chceš jiný jazyk, přepne na Gemini Live.
