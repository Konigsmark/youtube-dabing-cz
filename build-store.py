#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build-store.py — z PLNÉ (osobní) verze vyrobí ČISTOU verzi pro Chrome Web Store.
Osobní zdroj (kořen projektu) zůstává beze změny.

Co dělá:
  - odebere oprávnění 'downloads' a host 'translate.googleapis.com'
  - vymění offscreen.js za live-only šablonu (src/offscreen.store.js) → žádné nahrávání
  - odstraní lame.min.js (MP3 enkodér)
  - vyřadí samostatnou stránku options.html/options.js (obsahuje volby nahrávání)
  - vyhodí z popup UI a z content/background logiku nahrávání
Výstup: build/store/ a build/youtube-dabing-cz-STORE-<verze>.zip
Test/CI: cesta výstupu jde přepsat proměnnou BUILD_OUT.
"""
import json, shutil, os, zipfile

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT_ROOT = os.environ.get("BUILD_OUT", ROOT)
OUT = os.path.join(OUT_ROOT, "build", "store")
def rel(*p): return os.path.join(OUT, *p)
def rm(*p):
    try: os.remove(rel(*p))
    except OSError as e: print("  (nešlo smazat %s: %s)" % (os.path.join(*p), e))

def edit(path, subs):
    with open(path, encoding="utf-8") as f: s = f.read()
    for old, new in subs:
        if old in s: s = s.replace(old, new)
        else: print("  ! POZOR: v %s nenalezen blok (změněný zdroj?):\n    %r" % (os.path.basename(path), old[:70]))
    with open(path, "w", encoding="utf-8") as f: f.write(s)

# --- čistý výstup + kopie zdroje ---
shutil.rmtree(os.path.join(OUT_ROOT, "build"), ignore_errors=True)
os.makedirs(OUT)
shutil.copy(os.path.join(ROOT, "manifest.json"), OUT)
shutil.copytree(os.path.join(ROOT, "src"),   rel("src"))
shutil.copytree(os.path.join(ROOT, "icons"), rel("icons"))

# --- manifest: pryč downloads, translate host, samostatná options stránka ---
m = json.load(open(rel("manifest.json"), encoding="utf-8"))
m["permissions"]      = [p for p in m["permissions"]      if p != "downloads"]
m["host_permissions"] = [h for h in m["host_permissions"] if "translate.googleapis.com" not in h]
m.pop("options_ui", None)
json.dump(m, open(rel("manifest.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
VER = m["version"]

# --- offscreen: live-only šablona; pryč lame + samostatné options ---
shutil.copy(rel("src", "offscreen.store.js"), rel("src", "offscreen.js"))
rm("src", "offscreen.store.js")
rm("src", "lame.min.js")
rm("src", "options.html")
rm("src", "options.js")
open(rel("src", "offscreen.html"), "w", encoding="utf-8").write(
    '<!DOCTYPE html><html><head><meta charset="utf-8"></head>\n<body><script src="offscreen.js"></script></body></html>\n')

# --- popup.html: odeber checkboxy nahrávání ---
RECBLOCK = '''      <div class="row check"><label><input type="checkbox" id="grecA"> Nahrávat AUDIO (dabing)</label></div>
      <div class="row check"><label><input type="checkbox" id="grecMp3"> Ukládat audio jako MP3 (jinak WAV)</label></div>
      <div class="row check"><label><input type="checkbox" id="grecV"> Nahrávat VIDEO (.webm)</label></div>
      <small class="hint">Nahrávání videa je volitelné, pro tvoje použití. Pro veřejnou verzi do Chrome Web Store ho nech vypnuté.</small>
      <div class="row check"><label><input type="checkbox" id="grecName"> Přeložit název souboru do cílového jazyka</label></div>
'''
edit(rel("src", "popup.html"), [(RECBLOCK, "")])

# --- popup.js ---
edit(rel("src", "popup.js"), [
 ('  geminiKey:"", geminiSubs:true, recordVideo:false, recordAudio:false, recordMp3:false, translateName:false',
  '  geminiKey:"", geminiSubs:true'),
 ('  $("grecV").checked = s.recordVideo; $("grecA").checked = s.recordAudio; $("grecMp3").checked = s.recordMp3; $("grecName").checked = s.translateName;\n', ''),
 ('    geminiKey:$("geminiKey").value.trim(), geminiSubs:$("gsubs").checked,\n    recordVideo:$("grecV").checked, recordAudio:$("grecA").checked, recordMp3:$("grecMp3").checked, translateName:$("grecName").checked\n  }, flash);',
  '    geminiKey:$("geminiKey").value.trim(), geminiSubs:$("gsubs").checked\n  }, flash);'),
 ('"gsubs","grecV","grecA","grecMp3","grecName"]) $(id).addEventListener("change", save);',
  '"gsubs"]) $(id).addEventListener("change", save);'),
])

# --- content.js ---
edit(rel("src", "content.js"), [
 ('    geminiKey: "", geminiSubs: true, recordVideo: false, recordAudio: false, recordMp3: false, translateName: false',
  '    geminiKey: "", geminiSubs: true'),
 ('''  // Přelož název (přes background) pro název ukládaného souboru; při chybě vrať originál.
  function translateTitle(text, tl) {
    return new Promise((resolve) => {
      if (!text || !tl) { resolve(text); return; }
      try {
        chrome.runtime.sendMessage({ type: "TRANSLATE_TEXT", text, tl }, (resp) => {
          if (chrome.runtime.lastError || !resp || resp.error || !resp.text) resolve(text);
          else resolve(resp.text);
        });
      } catch (e) { resolve(text); }
    });
  }
  async function enableGemini() {
    active = true; updateButtons();
    let __title = getVideoTitle();
    if (settings.translateName && (settings.recordVideo || settings.recordAudio)) {
      try { __title = await translateTitle(__title, settings.targetLang); } catch (e) {}
    }
    chrome.runtime.sendMessage({ type: "GEMINI_START", apiKey: settings.geminiKey, lang: settings.targetLang, recordVideo: settings.recordVideo, recordAudio: settings.recordAudio, recordMp3: settings.recordMp3, title: __title }, (resp) => {''',
  '''  function enableGemini() {
    active = true; updateButtons();
    chrome.runtime.sendMessage({ type: "GEMINI_START", apiKey: settings.geminiKey, lang: settings.targetLang }, (resp) => {'''),
])

# --- background.js ---
edit(rel("src", "background.js"), [
 ('  if (msg.type === "TRANSLATE_TEXT"){ translateText(msg.text, msg.tl).then(send).catch((e)=>send({error:errstr(e)})); return true; }\n', ''),
 ('''
// ---- Překlad textu (bezplatný Google endpoint, jen pro název souboru) ----
async function translateText(text, tl) {
  if (!text || !tl) return { text: text || "" };
  try {
    const url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=" + encodeURIComponent(tl) + "&dt=t&q=" + encodeURIComponent(text);
    const r = await fetch(url);
    if (!r.ok) return { text };
    const j = await r.json();
    const out = ((j && j[0]) || []).map((seg) => (seg && seg[0]) || "").join("");
    return { text: out || text };
  } catch (e) { return { text }; }
}''', ''),
 (', recordVideo: !!msg.recordVideo, recordAudio: !!msg.recordAudio, recordMp3: !!msg.recordMp3, title: msg.title || "" });',
  ' });'),
])

# --- ZIP ---
zpath = os.path.join(OUT_ROOT, "build", "youtube-dabing-cz-STORE-%s.zip" % VER)
with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
    z.write(rel("manifest.json"), "manifest.json")
    for folder in ("src", "icons"):
        for root, _, files in os.walk(rel(folder)):
            for fn in files:
                full = os.path.join(root, fn)
                z.write(full, os.path.relpath(full, OUT))
print("HOTOVO ->", zpath)
print("Verze:", VER, "| oprávnění:", ",".join(m["permissions"]))
