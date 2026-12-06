# Kontrola oficiální dokumentace a rozšíření

Datum: 14. 9. 2026. Kontrolovaná verze: 0.16.2 v adresáři youtube-dabing-cz-0.16.0.

## Zdroje

- https://ai.google.dev/gemini-api/docs/live-api/live-translate
- https://ai.google.dev/api/live#BidiGenerateContentSetup
- https://ai.google.dev/api/generate-content#v1beta.GenerationConfig
- https://developer.chrome.com/docs/extensions/how-to/web-platform/screen-capture

## Závěry

1. Live Translate používá model gemini-3.5-live-translate-preview a WebSocket v1beta BidiGenerateContent. Čeština má kód cs. Současný kód odpovídá.
2. Referenční BidiGenerateContentSetup obsahuje outputAudioTranscription přímo pod setup. GenerationConfig obsahuje translationConfig, nikoli outputAudioTranscription. Návod Live Translate má v přímém WebSocket příkladu i v popisu přepisu rozpor s referencí: přepis vkládá do generationConfig. Nelze obě podoby zároveň označit za ověřené proti serveru. Verze 0.16.2 se řídí referencí.
3. SDK config není přímo drátová zpráva setup: SDK převádí svou konfiguraci na strukturu protokolu. Kopírování SDK konfigurace bez převodu není dostatečná validace.
4. Před odesíláním audio bloků je nutné čekat na setupComplete. Současný kód to dělá.
5. Vstup: mono PCM16 little-endian, 16 kHz, přibližně 100 ms bloky. Výstup: PCM16 24 kHz. Kód používá odpovídající formáty. Kvalita resamplingu a skutečné vzorky z karty nebyly změřeny.
6. echoTargetLanguage=false znamená, že český vstup nemusí produkovat hlasový výstup. Test je nutné provést s cizojazyčnou řečí.
7. Chrome od verze 116 podporuje předání streamId ze service workeru do offscreen dokumentu po uživatelském vyvolání rozšíření. Použitá architektura odpovídá. Manifest zatím neurčuje minimum_chrome_version.
8. Chrome při capture vyžaduje vlastní připojení zachyceného zvuku k audio destination, má-li být slyšet originál. Náš AudioWorklet pouze odesílá PCM a neplní výstupní buffer. Originál tedy při Gemini neběží do reproduktorů; pokud překlad nepřijde, je úplné ticho. Toto vysvětluje projev, nikoli příčinu odmítnutí JSONu.
9. Upřesnění staršího STAV.md: snížení video.volume v enable() se týká titulkové větve. Gemini větev se vrací před touto úpravou. Nelze z této části dovozovat ztlumený vstup Gemini.
10. Background vrací ok před setupComplete a content script předčasně hlásí běžící dabing. Jde o potvrzení odeslání startu, nikoli funkčního spojení. To je další závada stavových hlášení.

## Co testy skutečně prokázaly

Lokální testy používají náhrady WebSocketu, Chromu a audio zařízení. Ověřují jen vybrané větve obsluhy chyb a strukturu vytvořeného objektu. Předchozí test struktury kopíroval předpoklad implementace, a proto nesprávné umístění přepisu neodhalil. Neprokázaly přijetí JSONu Googlem, platnost klíče, přístup k modelu ani slyšitelný překlad.

## Další diagnostický krok

Získat celý text serverové chyby včetně názvu odmítnutého pole a ověřit skutečně načtenou verzi 0.16.2. Samotné „invalid json“ nerozlišuje odmítnuté pole, chybný typ a jinou chybu protokolu. Neopakovat přesuny polí bez tohoto důkazu. Poté ověřit setupComplete, příchozí PCM a přehrání v běžícím AudioContextu. API klíč do dokumentace a logů nezapisovat.
