# Guide: how to get API keys for YouTube Dabing CZ

The extension can dub with four engines. The **built-in voice** works instantly and free,
no key needed. The other three engines require your own API key (entered in the extension,
kept only in your browser, never sent anywhere except to that service).

| Engine | Key | Cost | When to use |
|---|---|---|---|
| **Built-in voice** | — | free | Quick, no setup. Basic quality. |
| **Google Gemini Live** | Gemini API key | paid (~$2/hour) | Best – audio→audio dubbing, no subtitles needed. |
| **Microsoft Azure** | key + region | free 0.5M chars/month | Cheap voices from subtitles. |
| **ElevenLabs** | API key | free 10,000 credits/month | Neural voice; free tier is non-commercial. |

> **Where to paste the key:** click the extension icon → **Další nastavení →** (More settings) →
> pick a **voice engine** → a key field appears.

---

## 1) Google Gemini (flagship engine)
Gemini Live translates audio to audio directly, no subtitles needed. It is **paid** (preview),
about **$2/hour**. Tip: record the dub once so you don't pay again on replay.

1. Open **https://aistudio.google.com/apikey** and sign in with your Google account.
2. Click **Create API key**.
3. Pick an existing Google Cloud project or let it create a new one.
4. Copy the key (starts with `AIza…`).
5. In the extension: **More settings → engine "Google (Gemini Live)" → Gemini API key** → paste.
6. **Billing:** Gemini Live preview needs a billing-enabled account. If dubbing errors out on a
   limit, enable billing in Google AI Studio / Google Cloud.
7. Track spend in **Google AI Studio → Usage / Spend** (delayed up to 24 h).

> Start Gemini dubbing via the **extension icon (popup)**, not just the on-page button — clicking
> the icon grants permission to capture the tab audio.

---

## 2) Microsoft Azure (cheap voices)
Azure has a permanent **Free F0 tier: 0.5 million characters/month** of neural TTS (~10 h),
renewed monthly. It reads on-screen subtitles, so keep CC on (ideally auto-translated).

1. Sign in at **https://portal.azure.com** (create a free account if needed; a card may be required
   for verification, but the F0 tier isn't charged).
2. **Create a resource** → search **Speech** → **Create**.
3. Fill in: Subscription, Resource group, **Region** (e.g. **West Europe** → use `westeurope`),
   Name, and **Pricing tier = Free F0**.
4. **Review + create → Create**, wait for deployment.
5. Open the resource → **Keys and Endpoint**.
6. Copy **KEY 1** and the **Region** (e.g. `westeurope`).
7. In the extension: **More settings → engine "Microsoft Natural via Azure"** → Azure key = KEY 1,
   Region = e.g. `westeurope`, Voice = Vlasta or Antonín.

> Azure voices here are **Czech** – for other target languages prefer Gemini.

---

## 3) ElevenLabs (neural voice)
Free tier gives **10,000 credits/month** (~10 minutes with Multilingual v2). The free tier is
**non-commercial** and requires attributing ElevenLabs. Reads subtitles (CC must be on).

1. Sign up / sign in at **https://elevenlabs.io**.
2. Top-right profile → **API Keys** (or *Settings → API Keys*).
3. Click **Create API Key**, name it, and **copy** it (shown only once).
4. In the extension: **More settings → engine "ElevenLabs"** → paste the **key** → click **Načíst**
   (Load) to fetch voices → pick a voice/model.

---

## Key security
- Keys are stored **locally** in your browser (`chrome.storage`) and sent **only** to the relevant
  service (Google / Azure / ElevenLabs). The extension author never sees them.
- **Never post a key publicly** (GitHub, screenshots, forums). Anyone who has it can spend on your account.
- If a key leaks, **revoke it** in the provider console and create a new one.
- For paid services, set a **spending limit / alert**.

## Which engine?
Leave the engine on **Automatic**: if the video has Czech (or translatable) subtitles it uses the
cheap Azure/built-in voice; when there are no subtitles or you want another language, it switches to Gemini Live.
