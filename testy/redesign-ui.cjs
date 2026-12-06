const fs=require('fs');
const p='youtube-dabing-cz-0.16.0/src/popup.html';
const old=fs.readFileSync(p,'utf8');
const langs=old.match(/<select id="lang">([\s\S]*?)<\/select>/)[1];
const icon=(name,cls='')=>`<svg class="icon ${cls}" aria-hidden="true"><use href="#${name}"/></svg>`;
const symbols=`<svg class="symbols" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs>
<symbol id="i-play" viewBox="0 0 24 24"><path d="m9 5 11 7-11 7Z"/></symbol>
<symbol id="i-wave" viewBox="0 0 24 24"><path d="M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4"/></symbol>
<symbol id="i-arrow" viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></symbol>
<symbol id="i-settings" viewBox="0 0 24 24"><path d="M4 7h16M4 17h16M8 4v6m8 4v6"/></symbol>
<symbol id="i-back" viewBox="0 0 24 24"><path d="M19 12H5m6-6-6 6 6 6"/></symbol>
<symbol id="i-download" viewBox="0 0 24 24"><path d="M12 3v12m-4-4 4 4 4-4M5 16v5h14v-5"/></symbol>
<symbol id="i-video" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 9 5 3-5 3Z"/></symbol>
<symbol id="i-audio" viewBox="0 0 24 24"><path d="M9 17V5l11-2v12M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="3"/><ellipse cx="17" cy="16" rx="3" ry="3"/></symbol>
<symbol id="i-globe" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></symbol>
</defs></svg>`;
fs.writeFileSync(p,`<!DOCTYPE html>
<html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="ui.css"><title>YouTube Dabing CZ · Gemini Live Translate</title></head>
<body class="popup">${symbols}
<header class="app-header"><div class="brand"><div class="brand-mark">${icon('i-wave')}</div><div><span class="brand-name">Dabing<span class="brand-cz">CZ</span></span><span class="brand-caption">GEMINI LIVE TRANSLATE</span></div></div><button id="more" class="icon-button" aria-label="Otevřít nastavení" title="Nastavení">${icon('i-settings')}</button></header>
<main id="viewBasic">
<section class="hero" aria-labelledby="heroTitle"><div class="hero-top"><span class="eyebrow">VIDEO BEZ JAZYKOVÝCH BARIÉR</span><span class="live-badge"><i></i> LIVE</span></div>
<h1 id="heroTitle">Stejné video.<br><span>Váš jazyk.</span></h1><p class="hero-copy">Poslouchejte překlad. Uložte si celý zážitek.</p>
<div class="waveform" aria-hidden="true">${[12,23,16,37,28,51,33,62,46,72,55,82,44,66,39,53,27,43,20,31,13,22,11,17].map((h,i)=>`<i style="--h:${h}px;--n:${i}"></i>`).join('')}</div>
<button id="fullVideo" class="full-button">${icon('i-play')}<span id="fullVideoLabel">Dabing celého videa</span>${icon('i-arrow','trailing')}</button>
<div class="hero-meta"><span>Od začátku až do konce</span><span>MP4 + MP3 <b>·</b> do 29 min</span></div>
<div id="fullProgress" class="full-progress" hidden><progress id="progressBar" max="100" value="0" aria-label="Průběh dabingu celého videa"></progress><span id="progressText"></span></div>
<p id="fullStatus" class="status" role="status" hidden></p></section>
<div class="language-row"><label for="lang">${icon('i-globe')} Překládat do</label><select id="lang" aria-label="Jazyk překladu">${langs}</select></div>
<section class="live-section" aria-labelledby="liveTitle"><div class="live-heading"><div class="section-icon">${icon('i-wave')}</div><div><h2 id="liveTitle">Dabing při sledování</h2><p>Pokračujte tam, kde právě jste.</p></div><button id="toggle" class="compact-button"><span id="toggleLabel">Spustit</span>${icon('i-play')}</button></div>
<label class="switch-row" for="recordDubbing"><span>Nahrávat také do souboru</span><input id="recordDubbing" type="checkbox" role="switch"><span class="switch-track" aria-hidden="true"></span></label>
<p id="status" class="status" role="status" hidden></p></section>
<section class="downloads" aria-labelledby="downloadsTitle"><div class="section-heading"><h2 id="downloadsTitle">Vaše nahrávka</h2><span id="recordBadge" class="pill">Zatím prázdná</span></div>
<div class="download-grid"><button id="downloadMp4" class="download-card" disabled>${icon('i-video')}<span><strong>Video <b>MP4</b></strong><small>Obraz + přeložený hlas</small></span>${icon('i-download','download-arrow')}</button><button id="downloadMp3" class="download-card" disabled>${icon('i-audio')}<span><strong>Audio <b>MP3</b></strong><small>Samostatný překlad</small></span>${icon('i-download','download-arrow')}</button></div>
<p id="recordStatus" class="record-caption" role="status">Soubory se objeví po dokončení nahrávání.</p><button id="recordFinish" class="text-button" hidden disabled>Dokončit nahrávku nyní ${icon('i-arrow')}</button>
</section>
<details class="help"><summary>Jak funguje nahrávání?</summary><p>Celý dabing přetočí video na začátek, počká na Gemini a spustí přehrávání rychlostí 1×. Kartu nechte otevřenou. Překlad má přirozené zpoždění.</p><p>Nahrává se obraz celé karty. Pro samotné video použijte celou obrazovku. Limit je 30 minut / 512 MB; celé video může mít nejvýše 29 minut. Reklama nebo přetočení automatický záznam přeruší.</p><p>Poslední nahrávka zůstane v prohlížeči do nahrazení další. Soubory uložte tlačítky MP4 a MP3.</p></details>
</main>
<main id="viewAdv" hidden>
<div class="settings-heading"><button id="back" class="icon-button" aria-label="Zpět na dabing">${icon('i-back')}</button><div><span class="eyebrow">PŘIZPŮSOBTE SI POSLECH</span><h1>Nastavení</h1></div><span id="saved" class="saved" role="status">Uloženo ${icon('i-check')}</span></div>
<section class="settings-card"><div class="section-heading"><h2>Gemini Live Translate</h2><span class="pill accent-pill">CELÝ DABING</span></div><p class="setting-description">Překlad řeči přímo z vašeho videa.</p>
<div id="geminiBox"><div class="field"><label for="geminiKey">Google API klíč</label><input type="password" id="geminiKey" autocomplete="off" placeholder="Vložte svůj Gemini API klíč" spellcheck="false"><small>Klíč získáte v Google AI Studio. Překlad využívá váš účet.</small></div><label class="switch-row" for="gsubs"><span>Zobrazovat přeložené titulky</span><input type="checkbox" id="gsubs" role="switch"><span class="switch-track" aria-hidden="true"></span></label></div>
<p class="setting-note">Hlas odvozuje Gemini z původní řeči. Mužský nebo ženský hlas tento překladový model neumožňuje spolehlivě vynutit.</p></section>
<section class="settings-card"><h2>Režim při sledování</h2><div class="field"><label for="engine">Překlad a hlas</label><select id="engine"><option value="gemini">Google · Gemini Live</option><option value="auto">Automaticky podle titulků</option><option value="azure">Microsoft · Azure</option><option value="elevenlabs">ElevenLabs</option><option value="builtin">Vestavěný hlas prohlížeče</option></select><small>Celý dabing a nahrávání vždy používají Gemini.</small></div>
<div id="builtinBox" class="field" hidden><label for="voice">Hlas prohlížeče</label><select id="voice"><option value="">Automaticky</option></select></div>
<div id="azureBox" hidden><div class="field"><label for="azureKey">Azure API klíč</label><input type="password" id="azureKey" autocomplete="off"></div><div class="field"><label for="azureRegion">Region</label><input type="text" id="azureRegion" placeholder="westeurope" autocomplete="off"></div><div class="field"><label for="azureVoice">Hlas</label><select id="azureVoice"><option value="cs-CZ-VlastaNeural">Vlasta · čeština</option><option value="cs-CZ-AntoninNeural">Antonín · čeština</option></select></div></div>
<div id="elevenBox" hidden><div class="field"><label for="elevenKey">ElevenLabs API klíč</label><input type="password" id="elevenKey" autocomplete="off"></div><div class="field"><label for="elevenVoice">Hlas</label><div class="inline-field"><select id="elevenVoice"><option value="">Vyberte hlas</option></select><button id="loadVoices" class="compact-button">Načíst</button></div><small id="voiceMsg" role="status"></small></div><div class="field"><label for="elevenModel">Model</label><select id="elevenModel"><option value="eleven_multilingual_v2">Multilingual v2</option><option value="eleven_turbo_v2_5">Turbo v2.5</option><option value="eleven_flash_v2_5">Flash v2.5</option></select></div></div>
<div id="ttsSettings"><div class="field"><label for="rate">Rychlost hlasu <output id="rateVal" for="rate"></output></label><input type="range" id="rate" min="0.5" max="2" step="0.1"></div><div id="pitchField" class="field"><label for="pitch">Výška hlasu <output id="pitchVal" for="pitch"></output></label><input type="range" id="pitch" min="0.5" max="2" step="0.1"></div><div class="field"><label for="volume">Hlasitost dabingu <output id="volVal" for="volume"></output></label><input type="range" id="volume" min="0" max="1" step="0.05"></div><label class="switch-row" for="mute"><span>Zeslabit originální zvuk</span><input type="checkbox" id="mute" role="switch"><span class="switch-track" aria-hidden="true"></span></label><div class="field"><label for="duck">Hlasitost originálu <output id="duckVal" for="duck"></output></label><input type="range" id="duck" min="0" max="1" step="0.05"></div></div>
<label class="switch-row" for="enabled"><span>Spouštět dabing automaticky</span><input type="checkbox" id="enabled" role="switch"><span class="switch-track" aria-hidden="true"></span></label></section>
</main>
<footer class="app-footer"><span id="connectionStatus"><i class="status-dot"></i> Kontroluji připojení</span><span id="versionLabel">v0.19.0</span></footer>
<script src="popup.js"></script></body></html>`);
